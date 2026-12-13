import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CalendarClockIcon,
  MoreHorizontalIcon,
  PlayIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useI18n, type MessageKey } from "@/i18n"
import {
  SCHEDULE_TYPES,
  schedulesApi,
  type Schedule,
  type SchedulePayload,
  type ScheduleStep,
} from "@/lib/api/schedules"
import { formatDateTime } from "@/lib/format"

type Editor = { mode: "create" } | { mode: "edit"; schedule: Schedule } | null

function emptyStep(): ScheduleStep {
  return {
    type: "command",
    payload: "",
    delaySec: 0,
    continueOnFailure: false,
  }
}

function toPayload(
  schedule: Pick<SchedulePayload, "name" | "cron" | "enabled"> & {
    payload?: string
    steps?: ScheduleStep[]
  },
  overrides: Partial<SchedulePayload> = {}
): SchedulePayload {
  const steps = (schedule.steps ?? []).map((step) => ({
    type: step.type,
    payload: step.payload ?? "",
    delaySec: Number(step.delaySec ?? 0) || 0,
    continueOnFailure: Boolean(step.continueOnFailure),
  }))
  const first = steps[0] ?? emptyStep()
  return {
    name: schedule.name,
    cron: schedule.cron,
    enabled: schedule.enabled,
    type: first.type,
    payload: first.payload,
    steps,
    ...overrides,
  }
}

export function ServerSchedulesPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const [editor, setEditor] = useState<Editor>(null)
  const [name, setName] = useState("")
  const [cron, setCron] = useState("0 0 4 * * *")
  const [enabled, setEnabled] = useState(true)
  const [steps, setSteps] = useState<ScheduleStep[]>([emptyStep()])
  const [removing, setRemoving] = useState<Schedule | null>(null)
  const [running, setRunning] = useState<Schedule | null>(null)
  const [error, setError] = useState<string | null>(null)

  const schedules = useQuery({
    queryKey: ["server", uuid, "schedules"],
    queryFn: () => schedulesApi.list(uuid),
    enabled: Boolean(uuid),
  })

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["server", uuid, "schedules"] })

  const onError = (cause: unknown) =>
    setError(cause instanceof Error ? cause.message : t("error.generic"))

  const save = useMutation({
    mutationFn: (payload: SchedulePayload) =>
      editor?.mode === "edit"
        ? schedulesApi.update(uuid, editor.schedule.id, payload)
        : schedulesApi.create(uuid, payload),
    onSuccess: () => {
      setEditor(null)
      setError(null)
      void invalidate()
    },
    onError,
  })

  const toggle = useMutation({
    mutationFn: (schedule: Schedule) =>
      schedulesApi.update(
        uuid,
        schedule.id,
        toPayload(schedule, { enabled: !schedule.enabled })
      ),
    onSuccess: () => {
      setError(null)
      void invalidate()
    },
    onError,
  })

  const remove = useMutation({
    mutationFn: (id: string) => schedulesApi.remove(uuid, id),
    onSuccess: () => {
      setRemoving(null)
      setError(null)
      void invalidate()
    },
    onError,
  })

  const run = useMutation({
    mutationFn: (id: string) => schedulesApi.run(uuid, id),
    onSuccess: () => {
      setRunning(null)
      setError(null)
    },
    onError,
  })

  function openCreate() {
    setName("")
    setCron("0 0 4 * * *")
    setEnabled(true)
    setSteps([emptyStep()])
    setError(null)
    setEditor({ mode: "create" })
  }

  function openEdit(schedule: Schedule) {
    setName(schedule.name)
    setCron(schedule.cron)
    setEnabled(schedule.enabled)
    setSteps(
      schedule.steps?.length
        ? schedule.steps.map((step) => ({ ...step }))
        : [emptyStep()]
    )
    setError(null)
    setEditor({ mode: "edit", schedule })
  }

  function updateStep(index: number, patch: Partial<ScheduleStep>) {
    setSteps((current) =>
      current.map((step, position) =>
        position === index ? { ...step, ...patch } : step
      )
    )
  }

  function submit() {
    if (!name.trim() || !cron.trim() || steps.length === 0) {
      return
    }
    const first = steps[0]
    save.mutate({
      name: name.trim(),
      cron: cron.trim(),
      enabled,
      type: first.type,
      payload: first.payload,
      steps,
    })
  }

  const rows = [...(schedules.data ?? [])].sort(
    (a, b) =>
      Number(b.enabled) - Number(a.enabled) || a.name.localeCompare(b.name)
  )
  const pending = save.isPending || toggle.isPending

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.schedules.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.schedules.description")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={schedules.isFetching}
            onClick={() => void schedules.refetch()}
          >
            {schedules.isFetching ? <Spinner /> : <RefreshCwIcon />}
            {t("common.refresh")}
          </Button>
          <Button size="sm" onClick={openCreate}>
            <PlusIcon />
            {t("server.schedules.create")}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {schedules.isLoading ? (
        <LoadingState />
      ) : schedules.isError ? (
        <ErrorState
          message={
            schedules.error instanceof Error
              ? schedules.error.message
              : undefined
          }
          onRetry={() => void schedules.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState title={t("server.schedules.empty")} />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("server.schedules.name")}</TableHead>
                <TableHead className="w-40 font-mono">
                  {t("server.schedules.cron")}
                </TableHead>
                <TableHead className="hidden w-40 lg:table-cell">
                  {t("server.schedules.nextRun")}
                </TableHead>
                <TableHead className="w-20">
                  {t("server.schedules.enabled")}
                </TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((schedule) => (
                <TableRow key={schedule.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <CalendarClockIcon className="size-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">{schedule.name}</span>
                      {schedule.lastStatus && (
                        <Badge variant="secondary">{schedule.lastStatus}</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {schedule.cron}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">
                    {schedule.enabled
                      ? formatDateTime(schedule.nextRunAt)
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={schedule.enabled}
                      disabled={toggle.isPending}
                      onCheckedChange={() => toggle.mutate(schedule)}
                    />
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={<Button variant="ghost" size="icon-sm" />}
                      >
                        <MoreHorizontalIcon />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setRunning(schedule)}>
                          <PlayIcon />
                          {t("server.schedules.run")}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => openEdit(schedule)}>
                          {t("server.schedules.edit")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setRemoving(schedule)}
                        >
                          <Trash2Icon />
                          {t("server.schedules.remove")}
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
        open={editor !== null}
        onOpenChange={(open) => !open && setEditor(null)}
      >
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editor?.mode === "edit"
                ? t("server.schedules.editTitle")
                : t("server.schedules.createTitle")}
            </DialogTitle>
            <DialogDescription>
              {t("server.schedules.dialogHint")}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm">
                {t("server.schedules.name")}
                <Input
                  autoFocus
                  value={name}
                  placeholder={t("server.schedules.namePlaceholder")}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                {t("server.schedules.cron")}
                <Input
                  value={cron}
                  className="font-mono"
                  placeholder="0 0 4 * * *"
                  onChange={(event) => setCron(event.target.value)}
                />
              </label>
            </div>

            <label className="flex items-center justify-between gap-4 text-sm">
              <span>{t("server.schedules.enabled")}</span>
              <Switch checked={enabled} onCheckedChange={setEnabled} />
            </label>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {t("server.schedules.steps")}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setSteps((current) => [...current, emptyStep()])
                  }
                >
                  <PlusIcon />
                  {t("server.schedules.addStep")}
                </Button>
              </div>

              {steps.map((step, index) => (
                <div key={index} className="rounded-lg border p-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={step.type}
                      className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm"
                      onChange={(event) =>
                        updateStep(index, { type: event.target.value })
                      }
                    >
                      {SCHEDULE_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {t(
                            `server.schedules.type.${type === "backup-reminder" ? "backup" : type}` as MessageKey
                          )}
                        </option>
                      ))}
                    </select>
                    {step.type === "command" && (
                      <Input
                        value={step.payload}
                        className="min-w-40 flex-1"
                        placeholder={t("server.schedules.commandPlaceholder")}
                        onChange={(event) =>
                          updateStep(index, { payload: event.target.value })
                        }
                      />
                    )}
                    <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      {t("server.schedules.stepDelay")}
                      <Input
                        type="number"
                        min={0}
                        value={step.delaySec}
                        className="w-20"
                        onChange={(event) =>
                          updateStep(index, {
                            delaySec: Number(event.target.value),
                          })
                        }
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-xs">
                      <Checkbox
                        checked={step.continueOnFailure}
                        onCheckedChange={(checked) =>
                          updateStep(index, {
                            continueOnFailure: checked === true,
                          })
                        }
                      />
                      {t("server.schedules.stepContinue")}
                    </label>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={index === 0}
                      aria-label={t("server.schedules.moveUp")}
                      onClick={() =>
                        setSteps((current) => {
                          if (index === 0) {
                            return current
                          }
                          const next = [...current]
                          ;[next[index - 1], next[index]] = [
                            next[index],
                            next[index - 1],
                          ]
                          return next
                        })
                      }
                    >
                      <ArrowUpIcon />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={index === steps.length - 1}
                      aria-label={t("server.schedules.moveDown")}
                      onClick={() =>
                        setSteps((current) => {
                          if (index >= current.length - 1) {
                            return current
                          }
                          const next = [...current]
                          ;[next[index + 1], next[index]] = [
                            next[index],
                            next[index + 1],
                          ]
                          return next
                        })
                      }
                    >
                      <ArrowDownIcon />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={steps.length <= 1}
                      aria-label={t("server.schedules.removeStep")}
                      onClick={() =>
                        setSteps((current) =>
                          current.filter((_, position) => position !== index)
                        )
                      }
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditor(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={
                pending || !name.trim() || !cron.trim() || steps.length === 0
              }
              onClick={submit}
            >
              {pending && <Spinner />}
              {t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={running !== null}
        onOpenChange={(open) => !open && setRunning(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.schedules.runTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.schedules.runDescription", {
                name: running?.name ?? "",
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRunning(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={run.isPending}
              onClick={() => running && run.mutate(running.id)}
            >
              {run.isPending && <Spinner />}
              {t("server.schedules.run")}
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
            <DialogTitle>{t("server.schedules.removeTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.schedules.removeDescription", {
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
              onClick={() => removing && remove.mutate(removing.id)}
            >
              {remove.isPending && <Spinner />}
              {t("server.schedules.remove")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
