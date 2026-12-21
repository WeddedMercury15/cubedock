import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useParams } from "@tanstack/react-router"
import {
  BellRingIcon,
  CalendarClockIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ClockIcon,
  CloudUploadIcon,
  CopyIcon,
  InfoIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  SquareIcon,
  TerminalIcon,
  Trash2Icon,
  TriangleAlertIcon,
} from "lucide-react"

import { EmptyState, LoadingState } from "@/components/page-state"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useIsMobile } from "@/hooks/use-mobile"
import { useServer } from "@/hooks/use-server"
import { useI18n } from "@/i18n"
import {
  SCHEDULE_TYPES,
  schedulesApi,
  type Schedule,
  type SchedulePayload,
  type ScheduleStep,
  type ScheduleTotals,
} from "@/lib/api/schedules"
import { describeCron } from "@/lib/cron"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

type Translate = (key: string, params?: Record<string, unknown>) => string

const PAGE_SIZES = [25, 50, 100, 250]
const MAX_STEPS = 12
const MAX_DELAY_SEC = 900
const MAX_NAME_LENGTH = 64
const NAME_PATTERN = /^[A-Za-z0-9._-]+$/
const PAYLOAD_TYPES = new Set(["command", "cleanup", "cloud-archive"])
const EXECUTABLE_TYPES = new Set<string>([...SCHEDULE_TYPES, "cloud-archive"])

const SCHEDULE_PERMISSION_ALIASES: Record<string, string[]> = {
  "schedule.read": ["schedule.write", "schedule.manage", "server.update"],
  "schedule.write": ["schedule.manage", "server.update"],
}

const TYPE_KEYS: Record<string, string> = {
  command: "typeCommand",
  start: "typeStart",
  stop: "typeStop",
  restart: "typeRestart",
  cleanup: "typeCleanup",
  "cloud-archive": "typeCloudArchive",
  "backup-reminder": "typeBackupReminder",
}

const LAST_STATUS_KEYS: Record<string, string> = {
  running: "lastRunning",
  success: "lastSuccess",
  failed: "lastFailed",
  interrupted: "lastInterrupted",
}

const STEP_STATUS_KEYS: Record<string, string> = {
  success: "lastSuccess",
  failed: "lastFailed",
  skipped: "stepSkipped",
  running: "lastRunning",
}

const CRON_PRESETS = [
  { key: "presetEvery5", value: "0 */5 * * * *" },
  { key: "presetEvery30", value: "0 */30 * * * *" },
  { key: "presetHourly", value: "0 0 * * * *" },
  { key: "presetDaily4", value: "0 0 4 * * *" },
  { key: "presetSunday4", value: "0 0 4 * * 0" },
] as const

type FormState = {
  name: string
  cron: string
  enabled: boolean
  steps: ScheduleStep[]
}

type Validation = {
  name?: string
  cron?: string
  stepsMessage?: string
  stepErrors: string[][]
  valid: boolean
}

type ConfirmAction =
  | { kind: "save"; payload: SchedulePayload; sourceName: string; editing: boolean }
  | { kind: "run"; schedule: Schedule }
  | { kind: "toggle"; schedule: Schedule }
  | { kind: "delete"; schedule: Schedule }

type TemplatePreset = {
  id: string
  label: string
  name: string
  cron: string
  type: string
  payload?: string
  steps?: ScheduleStep[]
}

type ConfirmFactData = { label: string; value: string; wide?: boolean }

function errorMessage(cause: unknown, fallback: string) {
  return cause instanceof Error && cause.message ? cause.message : fallback
}

function typeLabel(tr: Translate, type: string) {
  const key = TYPE_KEYS[type]
  return key ? tr(`schedules.${key}`) : type
}

function lastStatusLabel(tr: Translate, status: string) {
  const key = LAST_STATUS_KEYS[status]
  return key ? tr(`schedules.${key}`) : status
}

function stepStatusLabel(tr: Translate, status: string) {
  const key = STEP_STATUS_KEYS[status]
  return key ? tr(`schedules.${key}`) : status
}

function statusVariant(status: string) {
  if (status === "success") return "default" as const
  if (status === "failed") return "destructive" as const
  if (status === "running") return "secondary" as const
  return "outline" as const
}

function cronText(tr: Translate, expression: string) {
  const description = describeCron(expression)
  const params: Record<string, unknown> = { ...(description.params ?? {}) }
  if (description.key === "weeklyOn") {
    params.weekday = tr(`cron.weekday.${String(params.weekday ?? "")}`)
  }
  return tr(`cron.${description.key}`, params)
}

function emptyStep(): ScheduleStep {
  return { type: "command", payload: "", delaySec: 0, continueOnFailure: false }
}

function emptyForm(): FormState {
  return { name: "", cron: "0 0 4 * * *", enabled: true, steps: [emptyStep()] }
}

function stepsOf(schedule: Pick<Schedule, "type" | "payload" | "steps">): ScheduleStep[] {
  const steps = schedule.steps ?? []
  if (steps.length > 0) {
    return steps.map((step) => ({
      type: step.type || "command",
      payload: step.payload ?? "",
      delaySec: Number(step.delaySec ?? 0) || 0,
      continueOnFailure: Boolean(step.continueOnFailure),
    }))
  }
  return [
    {
      type: schedule.type || "command",
      payload: schedule.payload ?? "",
      delaySec: 0,
      continueOnFailure: false,
    },
  ]
}

function formFromSchedule(schedule: Schedule): FormState {
  const steps = stepsOf(schedule)
  return {
    name: schedule.name ?? "",
    cron: schedule.cron ?? "",
    enabled: Boolean(schedule.enabled),
    steps,
  }
}

function typeSummary(tr: Translate, steps: ScheduleStep[]) {
  if (steps.length > 1) {
    return tr("schedules.pipelineSummary", { count: steps.length })
  }
  return typeLabel(tr, steps[0]?.type ?? "command")
}

function stepLine(tr: Translate, step: ScheduleStep, index?: number) {
  const base =
    index === undefined
      ? typeLabel(tr, step.type)
      : `${index + 1}. ${typeLabel(tr, step.type)}`
  const extras: string[] = []
  if (step.payload) extras.push(step.payload)
  if (step.delaySec > 0) extras.push(tr("schedules.stepDelayShort", { sec: step.delaySec }))
  if (step.continueOnFailure) extras.push(tr("schedules.stepContinueShort"))
  return extras.length > 0 ? `${base} (${extras.join(" · ")})` : base
}

function stepsText(tr: Translate, steps: ScheduleStep[]) {
  return steps.map((step, index) => stepLine(tr, step, index)).join("\n")
}

function lastRunStepsText(tr: Translate, schedule: Schedule) {
  const steps = schedule.lastRun?.steps ?? []
  if (steps.length === 0) return ""
  return steps
    .map((step) => {
      const line = `${step.index + 1}. ${typeLabel(tr, step.type)} — ${stepStatusLabel(tr, step.status)}`
      return step.error ? `${line}: ${step.error}` : line
    })
    .join("\n")
}

function cleanupPathValid(value: string) {
  const text = value.trim()
  if (!text || text === "/" || text === ".") return false
  return !text.split(/[\\/]+/).includes("..")
}

function validateForm(
  form: FormState,
  tr: Translate,
  existingNames: string[],
  editing: boolean
): Validation {
  const validation: Validation = { stepErrors: [], valid: true }
  const name = form.name.trim()
  if (!name) validation.name = tr("schedules.errNameRequired")
  else if (name.length > MAX_NAME_LENGTH) {
    validation.name = tr("schedules.errNameTooLong", { max: MAX_NAME_LENGTH })
  } else if (!NAME_PATTERN.test(name)) validation.name = tr("schedules.errNameInvalid")
  else if (!editing && existingNames.includes(name)) validation.name = tr("schedules.errDuplicate")

  const cron = form.cron.trim()
  if (!cron) validation.cron = tr("schedules.errCronRequired")
  else if (cron.split(/\s+/).length !== 6) validation.cron = tr("schedules.errCronShape")

  if (form.steps.length === 0) validation.stepsMessage = tr("schedules.errStepsRequired")
  else if (form.steps.length > MAX_STEPS) {
    validation.stepsMessage = tr("schedules.errStepsTooMany", { max: MAX_STEPS })
  }

  validation.stepErrors = form.steps.map((step, index) => {
    const errors: string[] = []
    if (!EXECUTABLE_TYPES.has(step.type)) {
      errors.push(tr("schedules.errStepUnsupported", { n: index + 1 }))
    } else if (step.type === "command" && !step.payload.trim()) {
      errors.push(tr("schedules.errStepPayload", { n: index + 1 }))
    } else if (step.type === "cleanup" && !cleanupPathValid(step.payload)) {
      errors.push(tr("schedules.errStepCleanup", { n: index + 1 }))
    }
    const delay = Number(step.delaySec)
    if (!Number.isFinite(delay) || delay < 0 || delay > MAX_DELAY_SEC) {
      errors.push(tr("schedules.errStepDelay", { max: MAX_DELAY_SEC }))
    }
    return errors
  })

  validation.valid =
    !validation.name &&
    !validation.cron &&
    !validation.stepsMessage &&
    validation.stepErrors.every((errors) => errors.length === 0)
  return validation
}

function buildPayload(form: FormState): SchedulePayload {
  const steps = form.steps.map((step) => ({
    type: step.type,
    payload: PAYLOAD_TYPES.has(step.type) ? (step.payload ?? "").trim() : "",
    delaySec: Number(step.delaySec) || 0,
    continueOnFailure: Boolean(step.continueOnFailure),
  }))
  const first = steps[0] ?? emptyStep()
  return {
    name: form.name.trim(),
    cron: form.cron.trim(),
    enabled: form.enabled,
    type: first.type,
    payload: first.payload,
    steps,
  }
}

function turnsOff(schedule: Schedule): SchedulePayload {
  return {
    name: schedule.name,
    cron: schedule.cron.trim(),
    enabled: !schedule.enabled,
    type: stepsOf(schedule)[0]?.type ?? schedule.type,
    payload: stepsOf(schedule)[0]?.payload ?? "",
    steps: stepsOf(schedule).map((step) => ({
      ...step,
      payload: PAYLOAD_TYPES.has(step.type) ? (step.payload ?? "").trim() : "",
    })),
  }
}

function readExpertMode() {
  try {
    const raw = window.localStorage.getItem("ui")
    return raw ? Boolean((JSON.parse(raw) as { expertMode?: boolean }).expertMode) : false
  } catch {
    return false
  }
}

function InfoField({
  label,
  value,
  testid,
  wide,
}: {
  label: string
  value: string
  testid?: string
  wide?: boolean
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-0.5 rounded-md border bg-muted/30 px-3 py-2",
        wide && "col-span-full"
      )}
      data-testid={testid}
    >
      <span className="text-xs text-muted-foreground">{label}</span>
      <span
        className={cn("text-sm font-medium break-words", wide ? "whitespace-pre-line" : "truncate")}
        title={value}
      >
        {value}
      </span>
    </div>
  )
}

function ConfirmFact({ label, value, wide }: ConfirmFactData) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-0.5 rounded-md border bg-muted/30 px-3 py-2",
        wide && "col-span-full"
      )}
    >
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm font-medium break-words whitespace-pre-line">{value}</span>
    </div>
  )
}

function IconAction({
  label,
  onClick,
  disabled,
  testid,
  destructive,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  testid?: string
  destructive?: boolean
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            data-testid={testid}
            disabled={disabled}
            onClick={onClick}
            className={destructive ? "text-destructive hover:text-destructive" : undefined}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function typeIcon(steps: ScheduleStep[], className = "size-4") {
  if (steps.length > 1) return <TerminalIcon className={className} />
  switch (steps[0]?.type) {
    case "command":
      return <TerminalIcon className={className} />
    case "start":
    case "stop":
    case "restart":
      return steps[0].type === "stop" ? (
        <SquareIcon className={className} />
      ) : (
        <PlayIcon className={className} />
      )
    case "cleanup":
      return <Trash2Icon className={className} />
    case "cloud-archive":
      return <CloudUploadIcon className={className} />
    case "backup-reminder":
      return <BellRingIcon className={className} />
    default:
      return <TerminalIcon className={className} />
  }
}

export function ServerSchedulesPage() {
  const { t } = useI18n()
  const tr = t as unknown as Translate
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const server = useServer(uuid)
  const isMobile = useIsMobile()

  const installBusy = Boolean(server.data?.installBusy)
  const permissionSet = useMemo(() => {
    const grants = server.data?.permissions ?? []
    const set = new Set<string>(grants)
    for (const grant of grants) {
      for (const implied of SCHEDULE_PERMISSION_ALIASES[grant] ?? []) set.add(implied)
    }
    return set
  }, [server.data])
  const can = (permission: string) => permissionSet.has("*") || permissionSet.has(permission)
  const canRead = can("schedule.read")
  const canWrite = can("schedule.write") && !installBusy

  const [expertMode, setExpertMode] = useState(() => readExpertMode())
  useEffect(() => {
    const onChange = (event: Event) => {
      setExpertMode(Boolean((event as CustomEvent<boolean>).detail))
    }
    window.addEventListener("cubedock:expert-mode", onChange)
    return () => window.removeEventListener("cubedock:expert-mode", onChange)
  }, [])
  const showTable = !isMobile && expertMode

  // list filters
  const [query, setQuery] = useState("")
  const [appliedQuery, setAppliedQuery] = useState("")
  const [status, setStatus] = useState("")
  const [typeFilter, setTypeFilter] = useState("")
  const [lastStatus, setLastStatus] = useState("")
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  useEffect(() => {
    const timer = window.setTimeout(() => setAppliedQuery(query), 300)
    return () => window.clearTimeout(timer)
  }, [query])

  const activeFilterCount = [status, typeFilter, lastStatus].filter(Boolean).length
  const hasFilters = Boolean(appliedQuery.trim() || activeFilterCount > 0)

  function resetFilters() {
    setQuery("")
    setAppliedQuery("")
    setStatus("")
    setTypeFilter("")
    setLastStatus("")
    setPage(1)
  }

  const list = useQuery({
    queryKey: [
      "server",
      uuid,
      "schedules",
      {
        q: appliedQuery.trim(),
        status,
        type: typeFilter,
        lastStatus,
        page,
        pageSize,
      },
    ],
    queryFn: () =>
      schedulesApi.list(uuid, {
        q: appliedQuery.trim() || undefined,
        status: status || undefined,
        type: typeFilter || undefined,
        lastStatus: lastStatus || undefined,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      }),
    enabled: Boolean(uuid) && canRead,
    placeholderData: (previous) => previous,
  })

  const rows = useMemo(() => {
    const data = list.data
    if (!data) return [] as Schedule[]
    const items = Array.isArray(data) ? data : data.results ?? data.tasks ?? []
    return items.map((item) => ({ ...item, steps: stepsOf(item) }))
  }, [list.data])

  const count = list.data
    ? Array.isArray(list.data)
      ? list.data.length
      : list.data.count ?? rows.length
    : 0
  const pageCount = Math.max(1, Math.ceil(count / pageSize))

  const totals: ScheduleTotals = useMemo(() => {
    if (list.data && !Array.isArray(list.data) && list.data.totals) return list.data.totals
    const sum = (test: (row: Schedule) => boolean) => rows.filter(test).length
    return {
      enabled: sum((row) => row.enabled),
      disabled: sum((row) => !row.enabled),
      command: sum((row) => (row.steps ?? []).every((step) => step.type === "command")),
      cleanup: sum((row) => (row.steps ?? []).some((step) => step.type === "cleanup")),
      lifecycle: sum((row) =>
        (row.steps ?? []).some((step) => ["start", "stop", "restart"].includes(step.type))
      ),
      backupReminder: sum((row) =>
        (row.steps ?? []).some((step) => step.type === "backup-reminder")
      ),
      running: sum((row) => row.lastStatus === "running"),
      success: sum((row) => row.lastStatus === "success"),
      failed: sum((row) => row.lastStatus === "failed"),
    }
  }, [list.data, rows])

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["server", uuid, "schedules"] })

  // editor state
  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<"create" | "edit">("create")
  const [editingName, setEditingName] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(() => emptyForm())
  const [attemptedSave, setAttemptedSave] = useState(false)
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorError, setEditorError] = useState("")
  const [saving, setSaving] = useState(false)
  const editorRequest = useRef(0)

  const validation = validateForm(
    form,
    tr,
    rows.map((row) => row.name),
    editorMode === "edit"
  )
  const showErrors = attemptedSave || Boolean(editorError)
  const hasUnsupported = form.steps.some((step) => !EXECUTABLE_TYPES.has(step.type))

  const templates: TemplatePreset[] = [
    {
      id: "daily-restart",
      label: tr("schedules.templateDailyRestart"),
      name: "daily-restart",
      cron: "0 0 4 * * *",
      type: "restart",
    },
    {
      id: "maintain",
      label: tr("schedules.templateMaintainPipeline"),
      name: "nightly-maintain",
      cron: "0 0 4 * * *",
      type: "stop",
      steps: [
        { type: "stop", payload: "", delaySec: 0, continueOnFailure: false },
        { type: "backup-reminder", payload: "", delaySec: 5, continueOnFailure: true },
        { type: "start", payload: "", delaySec: 10, continueOnFailure: false },
        { type: "command", payload: tr("schedules.payloadMaintainDone"), delaySec: 0, continueOnFailure: true },
      ],
    },
    {
      id: "announce",
      label: tr("schedules.templateAnnounce"),
      name: "announcement",
      cron: "0 */30 * * * *",
      type: "command",
      payload: tr("schedules.payloadExample"),
    },
    {
      id: "backup-reminder",
      label: tr("schedules.templateBackupReminder"),
      name: "backup-reminder",
      cron: "0 0 4 * * *",
      type: "backup-reminder",
    },
  ]

  function openCreate() {
    if (!canWrite) {
      toast.add({ title: tr("schedules.noPermissionManage"), type: "error" })
      return
    }
    editorRequest.current += 1
    setEditorMode("create")
    setEditingName(null)
    setEditorError("")
    setAttemptedSave(false)
    setEditorLoading(false)
    setForm(emptyForm())
    setEditorOpen(true)
  }

  function closeEditor() {
    editorRequest.current += 1
    setEditorOpen(false)
    setEditorLoading(false)
    setSaving(false)
  }

  function openEdit(schedule: Schedule) {
    if (!canWrite) return
    const request = ++editorRequest.current
    setEditorMode("edit")
    setEditingName(schedule.name)
    setEditorError("")
    setAttemptedSave(false)
    setForm(formFromSchedule(schedule))
    setEditorOpen(true)
    setEditorLoading(true)
    schedulesApi
      .detail(uuid, schedule.name)
      .then((response) => {
        if (request !== editorRequest.current) return
        const task = response?.task
        if (!task) throw new Error(tr("schedules.editorLoadFailed"))
        setForm(formFromSchedule(task))
      })
      .catch((cause) => {
        if (request !== editorRequest.current) return
        setEditorError(errorMessage(cause, tr("schedules.editorLoadFailed")))
      })
      .finally(() => {
        if (request === editorRequest.current) setEditorLoading(false)
      })
  }

  function duplicate(schedule: Schedule) {
    if (!canWrite) return
    const request = ++editorRequest.current
    const names = new Set(rows.map((row) => row.name))
    let candidate = `${schedule.name}-copy`
    let attempt = 2
    while (names.has(candidate)) {
      candidate = `${schedule.name}-copy-${attempt}`
      attempt += 1
    }
    setEditorMode("create")
    setEditingName(null)
    setEditorError("")
    setAttemptedSave(false)
    setForm({ ...formFromSchedule(schedule), name: candidate, enabled: true })
    setEditorOpen(true)
    setEditorLoading(true)
    schedulesApi
      .detail(uuid, schedule.name)
      .then((response) => {
        if (request !== editorRequest.current) return
        const task = response?.task
        if (!task) throw new Error(tr("schedules.duplicateLoadFailed"))
        setForm({ ...formFromSchedule(task), name: candidate })
      })
      .catch((cause) => {
        if (request !== editorRequest.current) return
        setEditorError(errorMessage(cause, tr("schedules.duplicateLoadFailed")))
      })
      .finally(() => {
        if (request === editorRequest.current) setEditorLoading(false)
      })
  }

  function applyTemplate(template: TemplatePreset) {
    const steps = template.steps?.length
      ? template.steps.map((step) => ({ ...step }))
      : [
          {
            type: template.type,
            payload: template.payload ?? "",
            delaySec: 0,
            continueOnFailure: false,
          },
        ]
    setForm((current) => ({
      ...current,
      name: current.name.trim() ? current.name : template.name,
      cron: template.cron,
      steps,
    }))
    setAttemptedSave(false)
  }

  function updateStep(index: number, patch: Partial<ScheduleStep>) {
    setForm((current) => ({
      ...current,
      steps: current.steps.map((step, i) => (i === index ? { ...step, ...patch } : step)),
    }))
  }

  function changeStepType(index: number, nextType: string) {
    setForm((current) => ({
      ...current,
      steps: current.steps.map((step, i) =>
        i === index
          ? {
              ...step,
              type: nextType,
              payload: PAYLOAD_TYPES.has(nextType) ? step.payload : "",
            }
          : step
      ),
    }))
  }

  function moveStep(index: number, delta: number) {
    setForm((current) => {
      const target = index + delta
      if (target < 0 || target >= current.steps.length) return current
      const next = [...current.steps]
      ;[next[index], next[target]] = [next[target], next[index]]
      return { ...current, steps: next }
    })
  }

  function removeStep(index: number) {
    setForm((current) => {
      if (current.steps.length <= 1) return current
      return { ...current, steps: current.steps.filter((_, i) => i !== index) }
    })
  }

  function addStep() {
    setForm((current) =>
      current.steps.length >= MAX_STEPS
        ? current
        : { ...current, steps: [...current.steps, emptyStep()] }
    )
  }

  // confirm / busy state
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [confirm, setConfirm] = useState<ConfirmAction | null>(null)
  const [runningName, setRunningName] = useState<string | null>(null)
  const [togglingName, setTogglingName] = useState<string | null>(null)
  const [deletingName, setDeletingName] = useState<string | null>(null)
  const confirmBusy = Boolean(runningName || togglingName || deletingName || saving)

  function openConfirm(action: ConfirmAction) {
    setConfirm(action)
    setConfirmOpen(true)
  }

  function requestSave() {
    if (!canWrite) {
      toast.add({ title: tr("schedules.noPermissionManage"), type: "error" })
      return
    }
    setAttemptedSave(true)
    if (!validation.valid) {
      toast.add({ title: tr("schedules.fixFormFirst"), type: "error" })
      return
    }
    const payload = buildPayload(form)
    openConfirm({
      kind: "save",
      payload,
      sourceName: editingName ?? payload.name,
      editing: editorMode === "edit",
    })
  }

  function requestToggle(schedule: Schedule) {
    if (!canWrite) {
      toast.add({ title: tr("schedules.noPermissionManage"), type: "error" })
      return
    }
    openConfirm({ kind: "toggle", schedule })
  }

  function requestRun(schedule: Schedule) {
    if (!canWrite) {
      toast.add({ title: tr("schedules.noPermissionManage"), type: "error" })
      return
    }
    openConfirm({ kind: "run", schedule })
  }

  function requestDelete(schedule: Schedule) {
    if (!canWrite) {
      toast.add({ title: tr("schedules.noPermissionManage"), type: "error" })
      return
    }
    openConfirm({ kind: "delete", schedule })
  }

  // detail sheet state
  const [detailOpen, setDetailOpen] = useState(false)
  const [detail, setDetail] = useState<Schedule | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState("")
  const detailRequest = useRef(0)

  function closeDetail() {
    detailRequest.current += 1
    setDetailOpen(false)
    setDetailLoading(false)
  }

  function openDetail(schedule: Schedule) {
    const request = ++detailRequest.current
    setDetail({ ...schedule, steps: stepsOf(schedule) })
    setDetailError("")
    setDetailOpen(true)
    setDetailLoading(true)
    schedulesApi
      .detail(uuid, schedule.name)
      .then((response) => {
        if (request !== detailRequest.current) return
        const task = response?.task
        if (!task) throw new Error(tr("schedules.detailLoadFailed"))
        setDetail({ ...task, steps: stepsOf(task) })
      })
      .catch((cause) => {
        if (request !== detailRequest.current) return
        setDetailError(errorMessage(cause, tr("schedules.detailLoadFailed")))
      })
      .finally(() => {
        if (request === detailRequest.current) setDetailLoading(false)
      })
  }

  async function handleConfirm() {
    if (!confirm || confirmBusy) return
    const current = confirm

    if (current.kind === "save") {
      setSaving(true)
      try {
        if (current.editing) {
          await schedulesApi.update(uuid, current.sourceName, current.payload)
        } else {
          await schedulesApi.create(uuid, current.payload)
        }
        toast.add({
          title: current.editing ? tr("schedules.msgUpdated") : tr("schedules.msgCreated"),
          type: "success",
        })
        setConfirmOpen(false)
        closeEditor()
        await invalidate()
      } catch (cause) {
        toast.add({
          title: errorMessage(
            cause,
            current.editing ? tr("schedules.updateFailed") : tr("schedules.saveFailed")
          ),
          type: "error",
        })
      } finally {
        setSaving(false)
      }
      return
    }

    if (current.kind === "run") {
      setRunningName(current.schedule.name)
      try {
        const response = await schedulesApi.run(uuid, current.schedule.name)
        toast.add({ title: tr("schedules.msgRunQueued"), type: "success" })
        setConfirmOpen(false)
        if (response?.task) {
          const fresh = response.task
          setDetail((previous) =>
            previous && previous.name === fresh.name
              ? { ...fresh, steps: stepsOf(fresh) }
              : previous
          )
        }
        await invalidate()
        await new Promise((resolve) => window.setTimeout(resolve, 350))
        await invalidate()
      } catch (cause) {
        toast.add({ title: errorMessage(cause, tr("schedules.runFailed")), type: "error" })
      } finally {
        setRunningName(null)
      }
      return
    }

    if (current.kind === "toggle") {
      setTogglingName(current.schedule.name)
      try {
        await schedulesApi.update(uuid, current.schedule.name, turnsOff(current.schedule))
        toast.add({
          title: current.schedule.enabled
            ? tr("schedules.msgDisabled")
            : tr("schedules.msgEnabled"),
          type: "success",
        })
        setConfirmOpen(false)
        setDetail((previous) =>
          previous && previous.name === current.schedule.name
            ? { ...previous, enabled: !current.schedule.enabled }
            : previous
        )
        await invalidate()
        if (detailOpen && detail?.name === current.schedule.name) {
          const request = ++detailRequest.current
          schedulesApi
            .detail(uuid, current.schedule.name)
            .then((response) => {
              if (request !== detailRequest.current || !response?.task) return
              setDetail({ ...response.task, steps: stepsOf(response.task) })
            })
            .catch(() => undefined)
        }
      } catch (cause) {
        toast.add({ title: errorMessage(cause, tr("schedules.updateFailed")), type: "error" })
      } finally {
        setTogglingName(null)
      }
      return
    }

    if (current.kind === "delete") {
      setDeletingName(current.schedule.name)
      try {
        await schedulesApi.remove(uuid, current.schedule.name)
        toast.add({ title: tr("schedules.msgDeleted"), type: "success" })
        setConfirmOpen(false)
        if (detail?.name === current.schedule.name) closeDetail()
        if (rows.length === 1 && page > 1) setPage(page - 1)
        await invalidate()
      } catch (cause) {
        toast.add({ title: errorMessage(cause, tr("schedules.deleteFailed")), type: "error" })
      } finally {
        setDeletingName(null)
      }
    }
  }

  const confirmView = useMemo(() => {
    if (!confirm) return null
    let title: string
    let description: string
    let note = ""
    let actionLabel: string
    let danger = false
    let facts: ConfirmFactData[]

    if (confirm.kind === "save") {
      const payload = confirm.payload
      title = confirm.editing ? tr("schedules.saveConfirmUpdate") : tr("schedules.saveConfirmCreate")
      description = confirm.editing
        ? tr("schedules.saveWarningUpdate")
        : tr("schedules.saveWarningCreate")
      note = `${tr("schedules.saveImmediate")}：${tr("schedules.saveImmediateDesc")}`
      actionLabel = confirm.editing ? tr("schedules.saveChanges") : tr("schedules.create")
      facts = [
        { label: tr("schedules.saveTask"), value: payload.name },
        { label: tr("schedules.taskType"), value: typeSummary(tr, payload.steps) },
        { label: tr("schedules.cronMeaning"), value: cronText(tr, payload.cron) },
        {
          label: tr("schedules.saveState"),
          value: payload.enabled
            ? tr("schedules.stateEnabledDesc")
            : tr("schedules.stateDisabledDesc"),
          wide: true,
        },
        { label: tr("schedules.stepsTitle"), value: stepsText(tr, payload.steps), wide: true },
      ]
    } else if (confirm.kind === "run") {
      const steps = stepsOf(confirm.schedule)
      title = tr("schedules.runTitle")
      description = tr("schedules.runWarning")
      actionLabel = tr("schedules.runNow")
      facts = [
        { label: tr("schedules.taskType"), value: typeSummary(tr, steps) },
        { label: tr("schedules.cronMeaning"), value: cronText(tr, confirm.schedule.cron) },
        {
          label: tr("schedules.runState"),
          value: confirm.schedule.enabled
            ? tr("schedules.statusEnabled")
            : tr("schedules.statusDisabled"),
        },
        { label: tr("schedules.stepsTitle"), value: stepsText(tr, steps), wide: true },
      ]
    } else if (confirm.kind === "toggle") {
      const steps = stepsOf(confirm.schedule)
      title = confirm.schedule.enabled
        ? tr("schedules.toggleDisableTitle")
        : tr("schedules.toggleEnableTitle")
      description = confirm.schedule.enabled
        ? tr("schedules.toggleDisableWarning")
        : tr("schedules.toggleEnableWarning")
      actionLabel = confirm.schedule.enabled ? tr("schedules.disable") : tr("schedules.enable")
      facts = [
        { label: tr("schedules.taskType"), value: typeSummary(tr, steps) },
        { label: tr("schedules.cronMeaning"), value: cronText(tr, confirm.schedule.cron) },
        {
          label: tr("schedules.nextState"),
          value: confirm.schedule.enabled
            ? tr("schedules.statusDisabled")
            : tr("schedules.statusEnabled"),
        },
      ]
    } else {
      const steps = stepsOf(confirm.schedule)
      title = tr("schedules.deleteTitle")
      description = tr("schedules.deleteWarning")
      actionLabel = tr("schedules.deleteConfirm")
      danger = true
      facts = [
        { label: tr("schedules.taskType"), value: typeSummary(tr, steps) },
        { label: tr("schedules.cronMeaning"), value: cronText(tr, confirm.schedule.cron) },
        { label: tr("schedules.stepsTitle"), value: stepsText(tr, steps), wide: true },
      ]
    }
    return { title, description, note, actionLabel, danger, facts }
  }, [confirm, tr])

  const guide = !canRead
    ? tr("schedules.guideNoRead")
    : (totals.failed ?? 0) > 0
      ? tr("schedules.guideFailed")
      : hasFilters && count === 0 && !list.isLoading
        ? tr("schedules.guideFiltersEmpty")
        : ""

  const detailSteps = detail ? stepsOf(detail) : []
  const detailExecutable = detailSteps.every((step) => EXECUTABLE_TYPES.has(step.type))
  const detailLastRunSteps = detail ? lastRunStepsText(tr, detail) : ""

  const statusItems: Record<string, string> = {
    "": tr("schedules.allStatuses"),
    enabled: tr("schedules.statusEnabled"),
    disabled: tr("schedules.statusDisabled"),
  }
  const typeItems: Record<string, string> = {
    "": tr("schedules.allTypes"),
    ...Object.fromEntries(SCHEDULE_TYPES.map((option) => [option, typeLabel(tr, option)])),
  }
  const lastStatusItems: Record<string, string> = {
    "": tr("schedules.allLastStatuses"),
    running: tr("schedules.lastRunning"),
    success: tr("schedules.lastSuccess"),
    failed: tr("schedules.lastFailed"),
    interrupted: tr("schedules.lastInterrupted"),
  }
  const pageSizeItems: Record<string, string> = Object.fromEntries(
    PAGE_SIZES.map((size) => [String(size), String(size)])
  )
  const stepTypeItems: Record<string, string> = Object.fromEntries(
    SCHEDULE_TYPES.map((option) => [option, typeLabel(tr, option)])
  )

  return (
    <div className="flex flex-col gap-4" data-testid="schedules-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {tr("schedules.title")}
          </h1>
          <p className="text-sm text-muted-foreground">{tr("schedules.description")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={list.isFetching}
            onClick={() => void list.refetch()}
          >
            {list.isFetching ? <Spinner /> : <RefreshCwIcon />}
            {tr("schedules.refresh")}
          </Button>
          {canWrite && (
            <Button size="sm" data-testid="schedule-new" onClick={openCreate}>
              <PlusIcon />
              {tr("schedules.newTask")}
            </Button>
          )}
        </div>
      </div>

      {list.isError && (
        <Alert variant="destructive" data-testid="schedule-list-error">
          <AlertDescription>{errorMessage(list.error, tr("schedules.loadFailed"))}</AlertDescription>
        </Alert>
      )}

      {installBusy && (
        <Alert data-testid="schedule-lifecycle-locked">
          <AlertDescription>{tr("install.featureLocked")}</AlertDescription>
        </Alert>
      )}

      {!installBusy && canRead && !canWrite && (
        <Alert data-testid="schedule-readonly">
          <AlertDescription>{tr("schedules.readOnly")}</AlertDescription>
        </Alert>
      )}

      {guide && (
        <Alert data-testid="schedule-guide">
          <InfoIcon />
          <AlertDescription>{guide}</AlertDescription>
        </Alert>
      )}

      {canRead && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <InfoIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-medium">{tr("schedules.aiHelperTitle")}</span>
                <span className="text-xs text-muted-foreground">
                  {tr("schedules.aiHelperBody")}
                </span>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              render={<Link to="/servers/$uuid/ai" params={{ uuid }} />}
            >
              {tr("schedules.aiHelperButton")}
            </Button>
          </CardContent>
        </Card>
      )}

      {!canRead ? (
        <EmptyState title={tr("schedules.noPermissionView")} />
      ) : (
        <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2 text-xs">
              <Badge variant="outline">
                {tr("schedules.summaryEnabled")} {totals.enabled ?? 0}
              </Badge>
              <Badge variant="outline">
                {tr("schedules.summaryDisabled")} {totals.disabled ?? 0}
              </Badge>
              <Badge variant="outline">
                {tr("schedules.summaryCommands")} {totals.command ?? 0}
              </Badge>
              <Badge variant="outline">
                {tr("schedules.summaryLifecycle")} {totals.lifecycle ?? 0}
              </Badge>
              <Badge variant="outline">
                {tr("schedules.summaryReminders")} {totals.backupReminder ?? 0}
              </Badge>
              {(totals.running ?? 0) > 0 && (
                <Badge variant="secondary">
                  {tr("schedules.lastRunning")} {totals.running}
                </Badge>
              )}
              {(totals.success ?? 0) > 0 && (
                <Badge variant="secondary">
                  {tr("schedules.lastSuccess")} {totals.success}
                </Badge>
              )}
              {(totals.failed ?? 0) > 0 && (
                <Badge variant="destructive">
                  {tr("schedules.lastFailed")} {totals.failed}
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-60">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-8"
                  value={query}
                  data-testid="schedule-query"
                  placeholder={tr("schedules.searchPlaceholder")}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      setAppliedQuery(query)
                      setPage(1)
                    }
                  }}
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                data-testid="schedule-search"
                onClick={() => {
                  setAppliedQuery(query)
                  setPage(1)
                }}
              >
                {tr("schedules.search")}
              </Button>
              <Button
                variant={filtersOpen ? "secondary" : "outline"}
                size="sm"
                data-testid="schedule-filter-toggle"
                onClick={() => setFiltersOpen((open) => !open)}
              >
                <SlidersHorizontalIcon />
                {tr("schedules.filter")}
                {activeFilterCount > 0 && (
                  <Badge variant="secondary" className="ml-0.5">
                    {activeFilterCount}
                  </Badge>
                )}
              </Button>
              {hasFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  data-testid="schedule-reset"
                  onClick={resetFilters}
                >
                  <RotateCcwIcon />
                  {tr("schedules.resetFilters")}
                </Button>
              )}
            </div>

            {filtersOpen && (
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={status}
                  items={statusItems}
                  onValueChange={(value) => {
                    setStatus(value ?? "")
                    setPage(1)
                  }}
                >
                  <SelectTrigger className="w-36" data-testid="schedule-status-filter">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">{tr("schedules.allStatuses")}</SelectItem>
                    <SelectItem value="enabled">{tr("schedules.statusEnabled")}</SelectItem>
                    <SelectItem value="disabled">{tr("schedules.statusDisabled")}</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={typeFilter}
                  items={typeItems}
                  onValueChange={(value) => {
                    setTypeFilter(value ?? "")
                    setPage(1)
                  }}
                >
                  <SelectTrigger className="w-44" data-testid="schedule-type-filter">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">{tr("schedules.allTypes")}</SelectItem>
                    {SCHEDULE_TYPES.map((option) => (
                      <SelectItem key={option} value={option}>
                        {typeLabel(tr, option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={lastStatus}
                  items={lastStatusItems}
                  onValueChange={(value) => {
                    setLastStatus(value ?? "")
                    setPage(1)
                  }}
                >
                  <SelectTrigger className="w-40" data-testid="schedule-last-status-filter">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">{tr("schedules.allLastStatuses")}</SelectItem>
                    <SelectItem value="running">{tr("schedules.lastRunning")}</SelectItem>
                    <SelectItem value="success">{tr("schedules.lastSuccess")}</SelectItem>
                    <SelectItem value="failed">{tr("schedules.lastFailed")}</SelectItem>
                    <SelectItem value="interrupted">{tr("schedules.lastInterrupted")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {list.isLoading && rows.length === 0 ? (
              <LoadingState label={tr("schedules.listTitle")} />
            ) : rows.length === 0 ? (
              <EmptyState
                title={hasFilters ? tr("schedules.emptyFiltered") : tr("schedules.empty")}
                description={
                  hasFilters ? tr("schedules.emptyFilteredHelp") : tr("schedules.guideHint")
                }
              />
            ) : showTable ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{tr("schedules.taskName")}</TableHead>
                      <TableHead>{tr("schedules.cron")}</TableHead>
                      <TableHead>{tr("schedules.taskType")}</TableHead>
                      <TableHead>{tr("schedules.colPayload")}</TableHead>
                      <TableHead>{tr("schedules.lastRun")}</TableHead>
                      <TableHead>{tr("schedules.nextRun")}</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((schedule) => {
                      const steps = stepsOf(schedule)
                      const running = schedule.lastStatus === "running"
                      const payloadPreview =
                        steps.length > 1
                          ? steps.map((step) => stepLine(tr, step)).join(" · ")
                          : steps[0]?.payload || "-"
                      return (
                        <TableRow key={schedule.id || schedule.name} data-testid="schedule-row">
                          <TableCell>
                            <button
                              type="button"
                              className="text-left text-sm font-medium hover:underline"
                              data-testid="schedule-detail"
                              onClick={() => openDetail(schedule)}
                            >
                              {schedule.name}
                            </button>
                            {schedule.lastStatus && (
                              <div className="mt-1">
                                <Badge variant={statusVariant(schedule.lastStatus)}>
                                  {lastStatusLabel(tr, schedule.lastStatus)}
                                </Badge>
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <code className="text-xs">{schedule.cron}</code>
                            <div className="text-xs text-muted-foreground">
                              {cronText(tr, schedule.cron)}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">{typeSummary(tr, steps)}</Badge>
                          </TableCell>
                          <TableCell className="max-w-56 text-xs break-words whitespace-normal">
                            {payloadPreview}
                          </TableCell>
                          <TableCell className="text-xs">
                            <div>{schedule.lastRunAt ? formatDateTime(schedule.lastRunAt) : "-"}</div>
                            {schedule.lastError && (
                              <div className="text-destructive">{schedule.lastError}</div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs">
                            {schedule.enabled && schedule.nextRunAt
                              ? formatDateTime(schedule.nextRunAt)
                              : "-"}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center justify-end gap-1">
                              <Switch
                                size="sm"
                                checked={schedule.enabled}
                                disabled={!canWrite || togglingName === schedule.name}
                                aria-label={
                                  schedule.enabled
                                    ? tr("schedules.disable")
                                    : tr("schedules.enable")
                                }
                                data-testid="schedule-row-toggle"
                                onCheckedChange={() => requestToggle(schedule)}
                              />
                              <IconAction
                                label={tr("schedules.runNow")}
                                testid="schedule-run-now"
                                disabled={!canWrite || running || Boolean(runningName)}
                                onClick={() => requestRun(schedule)}
                              >
                                <PlayIcon />
                              </IconAction>
                              <IconAction
                                label={tr("schedules.edit")}
                                testid="schedule-edit"
                                disabled={!canWrite}
                                onClick={() => openEdit(schedule)}
                              >
                                <PencilIcon />
                              </IconAction>
                              <IconAction
                                label={tr("schedules.duplicate")}
                                testid="schedule-duplicate"
                                disabled={!canWrite}
                                onClick={() => duplicate(schedule)}
                              >
                                <CopyIcon />
                              </IconAction>
                              <IconAction
                                label={tr("schedules.delete")}
                                testid="schedule-delete"
                                disabled={!canWrite}
                                destructive
                                onClick={() => requestDelete(schedule)}
                              >
                                <Trash2Icon />
                              </IconAction>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {rows.map((schedule) => {
                  const steps = stepsOf(schedule)
                  const running = schedule.lastStatus === "running"
                  const statusText = schedule.lastStatus
                    ? `${lastStatusLabel(tr, schedule.lastStatus)}${
                        schedule.lastRunAt ? ` · ${formatDateTime(schedule.lastRunAt)}` : ""
                      }${schedule.lastError ? ` · ${schedule.lastError}` : ""}`
                    : ""
                  return (
                    <Card key={schedule.id || schedule.name} data-testid="schedule-card">
                      <CardContent className="flex flex-col gap-3">
                        <div className="flex items-start gap-3">
                          <div className="rounded-md bg-muted p-2 text-muted-foreground">
                            {typeIcon(steps)}
                          </div>
                          <div className="flex min-w-0 flex-1 flex-col gap-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                className="text-left text-sm font-semibold hover:underline"
                                data-testid="schedule-card-detail"
                                onClick={() => openDetail(schedule)}
                              >
                                {schedule.name}
                              </button>
                              {schedule.lastStatus && (
                                <span title={statusText}>
                                  <Badge variant={statusVariant(schedule.lastStatus)}>
                                    {lastStatusLabel(tr, schedule.lastStatus)}
                                  </Badge>
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <CalendarClockIcon className="size-3.5 shrink-0" />
                              <span className="truncate" title={cronText(tr, schedule.cron)}>
                                {cronText(tr, schedule.cron)}
                              </span>
                            </div>
                            {schedule.enabled && schedule.nextRunAt && (
                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <ClockIcon className="size-3.5 shrink-0" />
                                <span>
                                  {tr("schedules.nextRun")} {formatDateTime(schedule.nextRunAt)}
                                </span>
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="secondary">{typeSummary(tr, steps)}</Badge>
                            </div>
                          </div>
                          <Switch
                            size="sm"
                            checked={schedule.enabled}
                            disabled={!canWrite || togglingName === schedule.name}
                            aria-label={
                              schedule.enabled ? tr("schedules.disable") : tr("schedules.enable")
                            }
                            data-testid="schedule-card-toggle"
                            onCheckedChange={() => requestToggle(schedule)}
                          />
                        </div>
                        {schedule.lastError && (
                          <Alert variant="destructive">
                            <AlertDescription className="text-xs">
                              {schedule.lastError}
                            </AlertDescription>
                          </Alert>
                        )}
                        <div className="flex items-center justify-end gap-1">
                          <IconAction
                            label={tr("schedules.runNow")}
                            testid="schedule-card-run"
                            disabled={!canWrite || running || Boolean(runningName)}
                            onClick={() => requestRun(schedule)}
                          >
                            <PlayIcon />
                          </IconAction>
                          <IconAction
                            label={tr("schedules.edit")}
                            testid="schedule-card-edit"
                            disabled={!canWrite}
                            onClick={() => openEdit(schedule)}
                          >
                            <PencilIcon />
                          </IconAction>
                          <IconAction
                            label={tr("schedules.duplicate")}
                            testid="schedule-card-duplicate"
                            disabled={!canWrite}
                            onClick={() => duplicate(schedule)}
                          >
                            <CopyIcon />
                          </IconAction>
                          <IconAction
                            label={tr("schedules.delete")}
                            testid="schedule-card-delete"
                            disabled={!canWrite}
                            destructive
                            onClick={() => requestDelete(schedule)}
                          >
                            <Trash2Icon />
                          </IconAction>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}

            {count > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <span>{tr("schedules.tasksCount", { count })}</span>
                  <Select
                    value={String(pageSize)}
                    items={pageSizeItems}
                    onValueChange={(value) => {
                      setPageSize(Number(value))
                      setPage(1)
                    }}
                  >
                    <SelectTrigger className="h-7 w-20">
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
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon-sm"
                    aria-label={tr("schedules.previousPage")}
                    disabled={page <= 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    <ChevronUpIcon className="rotate-180" />
                  </Button>
                  <span>
                    {page} / {pageCount}
                  </span>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    aria-label={tr("schedules.nextPage")}
                    disabled={page >= pageCount}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    <ChevronDownIcon />
                  </Button>
                </div>
              </div>
            )}
        </div>
      )}

      {/* Editor dialog */}
      <Dialog
        open={editorOpen}
        onOpenChange={(open) => {
          if (!open && !saving) closeEditor()
        }}
      >
        <DialogContent
          className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl"
          data-testid="schedule-editor-modal"
        >
          <DialogHeader>
            <DialogTitle>
              {editorMode === "edit" && editingName
                ? tr("schedules.editing", { name: editingName })
                : tr("schedules.createTitle")}
            </DialogTitle>
            <DialogDescription>{tr("schedules.taskEditor")}</DialogDescription>
          </DialogHeader>

          {editorError && (
            <Alert variant="destructive" data-testid="schedule-editor-detail-error">
              <AlertDescription>{editorError}</AlertDescription>
            </Alert>
          )}

          {hasUnsupported && (
            <Alert>
              <TriangleAlertIcon />
              <AlertDescription>{tr("schedules.unsupportedTypeWarning")}</AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col gap-3">
            {editorMode === "create" && canWrite && (
              <div
                className="flex flex-col gap-2 rounded-lg border p-3"
                data-testid="schedule-templates"
              >
                <span className="text-xs text-muted-foreground">
                  {tr("schedules.templatesHint")}
                </span>
                <div className="flex flex-wrap gap-2">
                  {templates.map((template) => (
                    <Button
                      key={template.id}
                      variant="outline"
                      size="sm"
                      data-testid={`schedule-template-${template.id}`}
                      disabled={editorLoading}
                      onClick={() => applyTemplate(template)}
                    >
                      {template.label}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium" htmlFor="schedule-name">
                {tr("schedules.taskName")}
              </label>
              <Input
                id="schedule-name"
                data-testid="schedule-name"
                value={form.name}
                placeholder={tr("schedules.namePlaceholder")}
                maxLength={MAX_NAME_LENGTH}
                disabled={editorMode === "edit" || !canWrite || editorLoading}
                aria-invalid={showErrors && Boolean(validation.name)}
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
              />
              {showErrors && validation.name && (
                <span className="text-xs text-destructive">{validation.name}</span>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium" htmlFor="schedule-cron">
                {tr("schedules.cron")}
              </label>
              <Input
                id="schedule-cron"
                data-testid="schedule-cron"
                value={form.cron}
                placeholder="0 0 4 * * *"
                disabled={!canWrite || editorLoading}
                aria-invalid={showErrors && Boolean(validation.cron)}
                onChange={(event) =>
                  setForm((current) => ({ ...current, cron: event.target.value }))
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") requestSave()
                }}
              />
              {form.cron.trim() && !validation.cron ? (
                <span
                  className="text-xs text-muted-foreground"
                  data-testid="schedule-cron-meaning"
                >
                  <strong>{tr("schedules.cronMeaningLabel")}: </strong>
                  {cronText(tr, form.cron)}
                </span>
              ) : showErrors && validation.cron ? (
                <span className="text-xs text-destructive">{validation.cron}</span>
              ) : null}
              <div className="flex flex-wrap gap-1.5">
                {CRON_PRESETS.map((preset) => (
                  <Button
                    key={preset.value}
                    type="button"
                    variant={form.cron === preset.value ? "default" : "outline"}
                    size="xs"
                    disabled={!canWrite || editorLoading}
                    data-testid={`schedule-cron-preset-${preset.key}`}
                    onClick={() => setForm((current) => ({ ...current, cron: preset.value }))}
                  >
                    {tr(`schedules.${preset.key}`)}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3" data-testid="schedule-steps-editor">
              <div>
                <div className="text-sm font-medium">{tr("schedules.stepsTitle")}</div>
                <p className="text-xs text-muted-foreground">
                  {tr("schedules.stepsHint", { max: MAX_STEPS })}
                </p>
              </div>

              {showErrors && validation.stepsMessage && (
                <p className="text-xs text-destructive">{validation.stepsMessage}</p>
              )}

              {form.steps.map((step, index) => (
                <div
                  key={index}
                  className="flex flex-col gap-2 rounded-lg border p-3"
                  data-testid={`schedule-step-${index}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      {tr("schedules.stepLabel", { n: index + 1 })}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <IconAction
                        label={tr("schedules.stepMoveUp")}
                        disabled={index === 0}
                        onClick={() => moveStep(index, -1)}
                      >
                        <ChevronUpIcon />
                      </IconAction>
                      <IconAction
                        label={tr("schedules.stepMoveDown")}
                        disabled={index === form.steps.length - 1}
                        onClick={() => moveStep(index, 1)}
                      >
                        <ChevronDownIcon />
                      </IconAction>
                      <IconAction
                        label={tr("schedules.stepRemove")}
                        disabled={form.steps.length <= 1}
                        onClick={() => removeStep(index)}
                      >
                        <Trash2Icon />
                      </IconAction>
                    </div>
                  </div>

                  <Select
                    value={step.type}
                    items={stepTypeItems}
                    onValueChange={(value) => {
                      if (value) changeStepType(index, value)
                    }}
                  >
                    <SelectTrigger
                      className="w-full"
                      disabled={!canWrite || editorLoading}
                      data-testid={`schedule-step-type-${index}`}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SCHEDULE_TYPES.map((option) => (
                        <SelectItem key={option} value={option}>
                          {typeLabel(tr, option)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {step.type === "command" && (
                    <div className="flex flex-col gap-1.5">
                      <label
                        className="text-xs text-muted-foreground"
                        htmlFor={`schedule-step-payload-${index}`}
                      >
                        {tr("schedules.commandPayload")}
                      </label>
                      <Textarea
                        id={`schedule-step-payload-${index}`}
                        data-testid={`schedule-step-payload-${index}`}
                        value={step.payload}
                        placeholder={tr("schedules.payloadExample")}
                        disabled={!canWrite || editorLoading}
                        onChange={(event) =>
                          updateStep(index, { payload: event.target.value })
                        }
                      />
                      <span className="text-xs text-muted-foreground">
                        {tr("schedules.payloadHint")}
                      </span>
                    </div>
                  )}

                  {step.type === "cleanup" && (
                    <div className="flex flex-col gap-1.5">
                      <label
                        className="text-xs text-muted-foreground"
                        htmlFor={`schedule-step-cleanup-${index}`}
                      >
                        {tr("schedules.cleanupPath")}
                      </label>
                      <Input
                        id={`schedule-step-cleanup-${index}`}
                        data-testid={`schedule-step-cleanup-${index}`}
                        value={step.payload}
                        placeholder="/logs/old.log"
                        disabled={!canWrite || editorLoading}
                        onChange={(event) =>
                          updateStep(index, { payload: event.target.value })
                        }
                      />
                      <span className="text-xs text-muted-foreground">
                        {tr("schedules.cleanupHint")}
                      </span>
                    </div>
                  )}

                  {step.type === "backup-reminder" && (
                    <p className="text-xs text-muted-foreground">
                      {tr("schedules.typeBackupReminderHint")}
                    </p>
                  )}

                  {step.type === "cloud-archive" && (
                    <p className="text-xs text-muted-foreground">
                      {tr("schedules.typeCloudArchiveHint")}
                    </p>
                  )}

                  <div className="flex flex-wrap items-end gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label
                        className="text-xs text-muted-foreground"
                        htmlFor={`schedule-step-delay-${index}`}
                      >
                        {tr("schedules.stepDelay")}
                      </label>
                      <Input
                        id={`schedule-step-delay-${index}`}
                        type="number"
                        min={0}
                        max={MAX_DELAY_SEC}
                        step={1}
                        className="w-28"
                        value={step.delaySec}
                        disabled={!canWrite || editorLoading}
                        onChange={(event) =>
                          updateStep(index, { delaySec: Number(event.target.value) })
                        }
                      />
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={step.continueOnFailure}
                        disabled={!canWrite || editorLoading}
                        onCheckedChange={(checked) =>
                          updateStep(index, { continueOnFailure: checked === true })
                        }
                      />
                      <span>{tr("schedules.stepContinueOnFailure")}</span>
                    </label>
                    <span className="text-xs text-muted-foreground">
                      {tr("schedules.stepContinueOnFailureHint")}
                    </span>
                  </div>

                  {showErrors &&
                    validation.stepErrors[index]?.map((message) => (
                      <p key={message} className="text-xs text-destructive">
                        {message}
                      </p>
                    ))}
                </div>
              ))}

              <div>
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="schedule-step-add"
                  disabled={!canWrite || editorLoading || form.steps.length >= MAX_STEPS}
                  onClick={addStep}
                >
                  <PlusIcon />
                  {tr("schedules.stepAdd")}
                </Button>
              </div>
            </div>

            <div className="flex items-start justify-between gap-3 rounded-lg border p-3">
              <div className="flex flex-col gap-0.5">
                <label className="text-sm font-medium" htmlFor="schedule-enabled">
                  {tr("schedules.enabledLabel")}
                </label>
                <span className="text-xs text-muted-foreground">
                  {form.enabled ? tr("schedules.enabledOn") : tr("schedules.enabledOff")}
                </span>
              </div>
              <Switch
                id="schedule-enabled"
                checked={form.enabled}
                disabled={!canWrite || editorLoading}
                onCheckedChange={(checked) =>
                  setForm((current) => ({ ...current, enabled: checked }))
                }
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              disabled={saving}
              data-testid="schedule-form-cancel"
              onClick={() => closeEditor()}
            >
              {tr("common.cancel")}
            </Button>
            <Button
              disabled={
                saving ||
                editorLoading ||
                !canWrite ||
                (attemptedSave && !validation.valid)
              }
              data-testid="schedule-save"
              onClick={requestSave}
            >
              {saving ? <Spinner /> : null}
              {editorMode === "edit" ? tr("schedules.saveChanges") : tr("schedules.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail sheet */}
      <Sheet
        open={detailOpen}
        onOpenChange={(open) => {
          if (!open) closeDetail()
        }}
      >
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 sm:max-w-lg!"
          data-testid="schedule-detail-sheet"
        >
          <SheetHeader>
            <SheetTitle data-testid="schedule-detail-name">
              {detail?.name ?? ""}
            </SheetTitle>
            <SheetDescription>{tr("schedules.detailTitle")}</SheetDescription>
          </SheetHeader>

          <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4">
            {detailError && (
              <Alert variant="destructive">
                <AlertDescription>{detailError}</AlertDescription>
              </Alert>
            )}
            {detail && (
              <>
                {detailLoading && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Spinner /> {tr("schedules.detailTitle")}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <InfoField
                    label={tr("schedules.taskType")}
                    value={typeSummary(tr, detailSteps)}
                    testid="schedule-detail-type"
                  />
                  <InfoField
                    label={tr("schedules.detailState")}
                    value={
                      detail.enabled ? tr("schedules.statusEnabled") : tr("schedules.statusDisabled")
                    }
                    testid="schedule-detail-state"
                  />
                  <InfoField
                    label={tr("schedules.detailExecutable")}
                    value={detailExecutable ? tr("schedules.yes") : tr("schedules.no")}
                    testid="schedule-detail-executable"
                  />
                </div>

                <InfoField
                  label={tr("schedules.cronMeaning")}
                  value={cronText(tr, detail.cron)}
                  testid="schedule-detail-cron-explanation"
                  wide
                />
                <InfoField
                  label={tr("schedules.stepsTitle")}
                  value={stepsText(tr, detailSteps)}
                  testid="schedule-detail-steps"
                  wide
                />

                <div className="grid grid-cols-2 gap-2">
                  <InfoField
                    label={tr("schedules.lastRun")}
                    value={detail.lastRunAt ? formatDateTime(detail.lastRunAt) : "-"}
                    testid="schedule-detail-last-run"
                  />
                  {detail.lastStatus && (
                    <InfoField
                      label={tr("schedules.detailLastStatus")}
                      value={lastStatusLabel(tr, detail.lastStatus)}
                      testid="schedule-detail-last-status"
                    />
                  )}
                  <InfoField
                    label={tr("schedules.nextRun")}
                    value={
                      detail.enabled && detail.nextRunAt
                        ? formatDateTime(detail.nextRunAt)
                        : "-"
                    }
                  />
                </div>

                {detail.lastError && (
                  <InfoField
                    label={tr("schedules.detailLastError")}
                    value={detail.lastError}
                    testid="schedule-detail-last-error"
                    wide
                  />
                )}
                {detailLastRunSteps && (
                  <InfoField
                    label={tr("schedules.detailLastRunSteps")}
                    value={detailLastRunSteps}
                    testid="schedule-detail-last-run-steps"
                    wide
                  />
                )}
                <InfoField
                  label={tr("schedules.cron")}
                  value={detail.cron}
                  testid="schedule-detail-cron"
                  wide
                />
              </>
            )}
          </div>

          <SheetFooter>
            {canWrite && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="schedule-detail-edit"
                    disabled={detailLoading || editorLoading}
                    onClick={() => {
                      if (!detail) return
                      const target = detail
                      closeDetail()
                      openEdit(target)
                    }}
                  >
                    <PencilIcon />
                    {tr("schedules.edit")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="schedule-detail-duplicate"
                    disabled={detailLoading}
                    onClick={() => {
                      if (!detail) return
                      const target = detail
                      closeDetail()
                      duplicate(target)
                    }}
                  >
                    <CopyIcon />
                    {tr("schedules.duplicate")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="schedule-detail-run-now"
                    disabled={detailLoading || Boolean(runningName) || detail?.lastStatus === "running"}
                    onClick={() => {
                      if (detail) requestRun(detail)
                    }}
                  >
                    <PlayIcon />
                    {tr("schedules.runNow")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="schedule-detail-toggle"
                    disabled={detailLoading || Boolean(togglingName) || !detail}
                    onClick={() => {
                      if (detail) requestToggle(detail)
                    }}
                  >
                    {detail?.enabled ? tr("schedules.disable") : tr("schedules.enable")}
                  </Button>
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  data-testid="schedule-detail-delete"
                  disabled={detailLoading || Boolean(deletingName) || !detail}
                  onClick={() => {
                    if (detail) requestDelete(detail)
                  }}
                >
                  <Trash2Icon />
                  {tr("schedules.delete")}
                </Button>
              </>
            )}
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Confirm dialog */}
      <Dialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!open && !confirmBusy) setConfirmOpen(false)
        }}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
          {confirmView && (
            <>
              <DialogHeader>
                <DialogTitle>{confirmView.title}</DialogTitle>
                <DialogDescription>{confirmView.description}</DialogDescription>
              </DialogHeader>

              <div className="grid gap-2 sm:grid-cols-2">
                {confirmView.facts.map((fact) => (
                  <ConfirmFact key={fact.label} {...fact} />
                ))}
              </div>

              {confirmView.note && (
                <p className="text-xs text-muted-foreground">{confirmView.note}</p>
              )}

              <DialogFooter>
                <Button
                  variant="outline"
                  disabled={confirmBusy}
                  data-testid="schedule-confirm-cancel"
                  onClick={() => setConfirmOpen(false)}
                >
                  {tr("common.cancel")}
                </Button>
                <Button
                  variant={confirmView.danger ? "destructive" : "default"}
                  disabled={confirmBusy}
                  data-testid="schedule-confirm-action"
                  onClick={() => void handleConfirm()}
                >
                  {confirmBusy ? <Spinner /> : null}
                  {confirmView.actionLabel}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
