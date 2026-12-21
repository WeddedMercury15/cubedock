import { useCallback, useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import {
  ChevronDownIcon,
  ChevronRightIcon,
  EyeIcon,
  InfoIcon,
  KeyRoundIcon,
  LockKeyholeIcon,
  PlusIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SaveIcon,
  SearchIcon,
  Trash2Icon,
  TriangleAlertIcon,
} from "lucide-react"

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
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useServer } from "@/hooks/use-server"
import { useI18n, type MessageKey } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import type {
  RestartPolicy,
  RestartPolicyResponse,
  ServerVariable,
  StartupRuntime,
  VariablesResponse,
} from "@/lib/api/types"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

const MIN_INTERVAL = 60
const MAX_INTERVAL = 3600
const MIN_PER_HOUR = 1
const MAX_PER_HOUR = 10
const MAX_COMMAND = 512
const DEFAULT_POLICY: RestartPolicy = {
  crashAutoRestart: true,
  minIntervalSeconds: MIN_INTERVAL,
  maxRestartsPerHour: 5,
}
const KEY_PATTERN = /^[A-Z_][A-Z0-9_]{1,79}$/
const RESERVED_KEYS = new Set(["SERVER_PORT"])
const CONTROL_FLOW =
  /(?:\b(?:if|then|else|elif|fi|while|until|for|do|done|case|esac|function|select)\b|\[\[|\]\]|\bsed\s+-i\b|\bgrep\s+-q\b)/i
const BOOL_TRUE = new Set(["true", "1", "yes", "on"])
const BOOL_VALUES = new Set(["true", "false", "1", "0", "yes", "no", "on", "off"])

// Permissions that implicitly grant another permission (same table as other server pages).
const PERMISSION_ALIASES: Record<string, string[]> = {
  "server.config": ["server.view", "server.update"],
}

type TFunction = ReturnType<typeof useI18n>["t"]
type TEFunction = ReturnType<typeof useI18n>["te"]

// Old build translated template variables through useCatalogText:
// `catalog.variables.<KEY>.name|description`, falling back to the raw backend
// value when the key is absent. Mirror that so managed-variable labels and
// descriptions are localized instead of showing raw English from the server.
function catalogText(
  key: string,
  fallback: string | undefined,
  t: TFunction,
  te: TEFunction
): string {
  const fullKey = `catalog.variables.${key || ""}` as MessageKey
  return te(fullKey) ? t(fullKey) : String(fallback ?? "")
}

function variableLabel(variable: ServerVariable, t: TFunction, te: TEFunction) {
  const raw =
    variable.templateVariable?.label ??
    variable.templateVariable?.name ??
    variable.key
  return catalogText(`${variable.key}.name`, raw, t, te)
}

function variableDescription(variable: ServerVariable, t: TFunction, te: TEFunction) {
  return catalogText(
    `${variable.key}.description`,
    variable.templateVariable?.description ?? "",
    t,
    te
  )
}

function normalizeVariables(response: VariablesResponse | undefined): {
  list: ServerVariable[]
  runtime: StartupRuntime | null
} {
  if (!response) return { list: [], runtime: null }
  if (Array.isArray(response)) return { list: response, runtime: null }
  const list =
    response.results ??
    response.variables ??
    response.variableList?.results ??
    []
  return { list, runtime: response.runtime ?? null }
}

function normalizePolicy(response: RestartPolicyResponse | undefined): RestartPolicy {
  if (!response) return { ...DEFAULT_POLICY }
  if ("crashAutoRestart" in response) return { ...response }
  return { ...(response.restartPolicy ?? DEFAULT_POLICY) }
}

function runtimeFrom(response: unknown): StartupRuntime | null {
  if (!response || typeof response !== "object") return null
  const value = response as { runtime?: StartupRuntime }
  return value.runtime ?? null
}

function isCustom(variable: ServerVariable) {
  return !variable.isManaged && !variable.isTemplateVariable
}

function isLocked(variable: ServerVariable) {
  return Boolean(variable.isManaged) || variable.templateVariable?.userEditable === false
}

function ruleType(variable: ServerVariable): string {
  return String(variable.templateVariable?.rules?.type ?? "string").toLowerCase()
}

function parseBool(value: string) {
  return BOOL_TRUE.has(String(value ?? "").trim().toLowerCase())
}

function joinOptions(variable: ServerVariable, t: TFunction) {
  const options = variable.templateVariable?.rules?.options ?? []
  return options.map((option) => String(option)).join(t("server.startup.hintListJoiner"))
}

function ruleHint(variable: ServerVariable, t: TFunction): string {
  const rules = variable.templateVariable?.rules
  if (!rules) return ""
  const type = ruleType(variable)
  if (type === "enum" && rules.options?.length) {
    return t("server.startup.hintEnum", { options: joinOptions(variable, t) })
  }
  const hasMin = rules.min !== undefined
  const hasMax = rules.max !== undefined
  if (type === "integer") {
    if (hasMin && hasMax) {
      return t("server.startup.hintIntegerRange", { min: rules.min, max: rules.max })
    }
    if (hasMin) return t("server.startup.hintIntegerMin", { min: rules.min })
    if (hasMax) return t("server.startup.hintIntegerMax", { max: rules.max })
  }
  if (type === "number") {
    if (hasMin && hasMax) {
      return t("server.startup.hintNumberRange", { min: rules.min, max: rules.max })
    }
    if (hasMin) return t("server.startup.hintNumberMin", { min: rules.min })
    if (hasMax) return t("server.startup.hintNumberMax", { max: rules.max })
  }
  return ""
}

function ruleDisplay(variable: ServerVariable, t: TFunction): string {
  const rules = variable.templateVariable?.rules
  if (!rules) return "-"
  const type = ruleType(variable)
  const parts: string[] = [type]
  if (rules.required) parts.push("required")
  if (rules.min !== undefined || rules.max !== undefined) {
    parts.push(`${rules.min ?? "-∞"}-${rules.max ?? "∞"}`)
  }
  if (rules.pattern) parts.push(`/${rules.pattern}/`)
  if (type === "enum" && rules.options?.length) {
    parts.push(rules.options.map((option) => String(option)).join(", "))
  }
  return ` ${t("server.startup.hintListJoiner")} `.length ? parts.join(" · ") : parts.join(" · ")
}

function validateValue(
  variable: ServerVariable,
  value: string,
  t: TFunction,
  te: TEFunction
): string[] {
  const label = variableLabel(variable, t, te)
  const rules = variable.templateVariable?.rules
  if (!rules) return []
  const type = ruleType(variable)
  const raw = String(value ?? "")
  const errors: string[] = []
  if (rules.required && raw.trim() === "") {
    errors.push(t("server.startup.ruleRequired", { label }))
    return errors
  }
  if (raw === "") return errors
  if (type === "integer") {
    const parsed = Number.parseInt(raw, 10)
    if (!Number.isFinite(parsed) || String(parsed) !== raw.trim()) {
      errors.push(t("server.startup.ruleInteger", { label }))
      return errors
    }
    if (rules.min !== undefined && parsed < rules.min) {
      errors.push(t("server.startup.ruleMin", { label, min: rules.min }))
    }
    if (rules.max !== undefined && parsed > rules.max) {
      errors.push(t("server.startup.ruleMax", { label, max: rules.max }))
    }
  } else if (type === "number") {
    const parsed = Number(raw)
    if (!Number.isFinite(parsed)) {
      errors.push(t("server.startup.ruleNumber", { label }))
      return errors
    }
    if (rules.min !== undefined && parsed < rules.min) {
      errors.push(t("server.startup.ruleMin", { label, min: rules.min }))
    }
    if (rules.max !== undefined && parsed > rules.max) {
      errors.push(t("server.startup.ruleMax", { label, max: rules.max }))
    }
  } else if (type === "boolean") {
    if (!BOOL_VALUES.has(raw.trim().toLowerCase())) {
      errors.push(t("server.startup.ruleBoolean", { label }))
    }
  } else if (type === "enum") {
    const options = (rules.options ?? []).map((option) => String(option))
    if (!options.includes(raw)) {
      errors.push(t("server.startup.ruleEnum", { label, options: joinOptions(variable, t) }))
    }
  }
  if (rules.pattern) {
    try {
      if (!new RegExp(rules.pattern).test(raw)) {
        errors.push(t("server.startup.rulePattern", { label }))
      }
    } catch {
      // Invalid regex from the server is treated as no constraint.
    }
  }
  return errors
}

function validateCommand(command: string, t: TFunction): string[] {
  const errors: string[] = []
  if (command.trim() === "") {
    errors.push(t("server.startup.errCommandRequired"))
    return errors
  }
  if (command.length > MAX_COMMAND) {
    errors.push(t("server.startup.errCommandTooLong", { max: String(MAX_COMMAND) }))
  }
  if (CONTROL_FLOW.test(command)) {
    errors.push(t("server.startup.errCommandControlFlow"))
  }
  return errors
}

function validateKey(
  key: string,
  list: ServerVariable[],
  t: TFunction
): string {
  const trimmed = key.trim()
  if (!trimmed) return t("server.startup.errKeyRequired")
  if (!KEY_PATTERN.test(trimmed)) return t("server.startup.errKeyFormat")
  if (RESERVED_KEYS.has(trimmed)) {
    return t("server.startup.errKeyManaged", { key: trimmed })
  }
  if (list.some((v) => !isCustom(v) && v.key === trimmed)) {
    return t("server.startup.errKeyTemplate", { key: trimmed })
  }
  return ""
}

function errorMessage(cause: unknown, fallback: MessageKey, t: TFunction) {
  if (cause instanceof Error && cause.message) return cause.message
  return t(fallback)
}

type VariableControlProps = {
  variable: ServerVariable
  value: string
  disabled: boolean
  onChange: (value: string) => void
  testId?: string
}

function VariableControl({ variable, value, disabled, onChange, testId }: VariableControlProps) {
  const { t } = useI18n()
  const type = ruleType(variable)
  const rules = variable.templateVariable?.rules
  if (type === "enum" && rules?.options?.length) {
    const items = Object.fromEntries(
      rules.options.map((option) => [String(option), String(option)])
    )
    return (
      <Select
        value={value || undefined}
        items={items}
        onValueChange={(next) => onChange(next ?? "")}
        disabled={disabled}
      >
        <SelectTrigger className="w-full" data-testid={testId}>
          <SelectValue placeholder={t("server.startup.valuePlaceholder")} />
        </SelectTrigger>
        <SelectContent>
          {rules.options.map((option) => (
            <SelectItem key={String(option)} value={String(option)}>
              {String(option)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  }
  if (type === "boolean") {
    return (
      <div className="flex justify-start" data-testid={testId}>
        <Switch
          checked={parseBool(value)}
          onCheckedChange={(checked) => onChange(checked ? "true" : "false")}
          disabled={disabled}
        />
      </div>
    )
  }
  if (type === "integer" || type === "number") {
    return (
      <Input
        data-testid={testId}
        type="number"
        min={rules?.min}
        max={rules?.max}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        placeholder={t("server.startup.valuePlaceholder")}
      />
    )
  }
  return (
    <Input
      data-testid={testId}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      placeholder={t("server.startup.valuePlaceholder")}
      className="font-mono"
    />
  )
}

export function ServerStartupPage() {
  const { t, te } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const server = useServer(uuid)

  const permissions = useMemo(() => server.data?.permissions ?? [], [server.data])
  const canUpdate = useCallback(
    () =>
      permissions.includes("*") ||
      permissions.includes("server.update") ||
      (PERMISSION_ALIASES["server.config"] ?? []).some((p) => permissions.includes(p)),
    [permissions]
  )()
  const installBusy = Boolean(server.data?.installBusy)
  const editable = canUpdate && !installBusy

  const variables = useQuery({
    queryKey: ["server", uuid, "variables"],
    queryFn: () => serversApi.variables(uuid, { limit: 250, offset: 0 }),
    enabled: Boolean(uuid),
  })
  const policyQuery = useQuery({
    queryKey: ["server", uuid, "restart-policy"],
    queryFn: () => serversApi.restartPolicy(uuid),
    enabled: Boolean(uuid),
  })

  const [localList, setLocalList] = useState<ServerVariable[]>([])
  const [values, setValues] = useState<Record<string, string>>({})
  const [savedValues, setSavedValues] = useState<Record<string, string>>({})
  const [runtime, setRuntime] = useState<StartupRuntime | null>(null)
  const [command, setCommand] = useState("")
  const [savedCommand, setSavedCommand] = useState("")
  const [policy, setPolicy] = useState<RestartPolicy>({ ...DEFAULT_POLICY })
  const [savedPolicy, setSavedPolicy] = useState<RestartPolicy>({ ...DEFAULT_POLICY })
  const [lastSaved, setLastSaved] = useState<string | null>(null)
  const [restartAdvanced, setRestartAdvanced] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [kind, setKind] = useState("custom")
  const [newKey, setNewKey] = useState("")
  const [newValue, setNewValue] = useState("")
  const [detailVariable, setDetailVariable] = useState<ServerVariable | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [confirm, setConfirm] = useState<
    "save" | "reset" | "resetOne" | "delete" | null
  >(null)
  const [resetTarget, setResetTarget] = useState<ServerVariable | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ServerVariable | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (server.data?.startup !== undefined) {
      setCommand(server.data.startup)
      setSavedCommand(server.data.startup)
    }
  }, [server.data?.startup])

  useEffect(() => {
    if (!variables.data) return
    const { list, runtime: nextRuntime } = normalizeVariables(variables.data)
    if (nextRuntime) setRuntime(nextRuntime)
    setLocalList((current) => {
      const pending = current.filter((v) => v.id.startsWith("new:"))
      return [...list, ...pending]
    })
    const snap: Record<string, string> = {}
    for (const v of list) snap[v.key] = v.value ?? ""
    setSavedValues(snap)
    setValues((current) => {
      const next = { ...current }
      for (const v of list) {
        if (!(v.key in next)) next[v.key] = v.value ?? ""
      }
      return next
    })
  }, [variables.data])

  useEffect(() => {
    if (!policyQuery.data) return
    const next = normalizePolicy(policyQuery.data)
    setPolicy(next)
    setSavedPolicy({ ...next })
    const nextRuntime = runtimeFrom(policyQuery.data)
    if (nextRuntime) setRuntime(nextRuntime)
  }, [policyQuery.data])

  const setValue = useCallback((key: string, value: string) => {
    setValues((current) => ({ ...current, [key]: value }))
  }, [])

  const changedVars = useMemo(
    () =>
      localList.filter((v) => {
        if (v.id.startsWith("new:")) return true
        return (values[v.key] ?? "") !== (savedValues[v.key] ?? "")
      }),
    [localList, values, savedValues]
  )

  const commandDirty = command.trim() !== savedCommand.trim()
  const policyDirty =
    policy.crashAutoRestart !== savedPolicy.crashAutoRestart ||
    policy.minIntervalSeconds !== savedPolicy.minIntervalSeconds ||
    policy.maxRestartsPerHour !== savedPolicy.maxRestartsPerHour
  const changedCount = changedVars.length + (commandDirty ? 1 : 0) + (policyDirty ? 1 : 0)

  const valueErrors = useMemo(() => {
    const errors: Record<string, string[]> = {}
    for (const v of localList) {
      const found = validateValue(v, values[v.key] ?? "", t, te)
      if (found.length) errors[v.key] = found
    }
    return errors
  }, [localList, values, t, te])
  const commandErrors = useMemo(
    () => (commandDirty ? validateCommand(command, t) : []),
    [commandDirty, command, t]
  )
  const keyError = useMemo(
    () => (newKey.trim() || newValue.trim() ? validateKey(newKey, localList, t) : ""),
    [newKey, newValue, localList, t]
  )
  const hasErrors =
    Object.keys(valueErrors).length > 0 || commandErrors.length > 0 || Boolean(keyError)

  const canSave = editable && changedCount > 0 && !hasErrors && !saving

  const kindFiltered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return localList.filter((v) => {
      if (kind === "managed" && !v.isManaged) return false
      if (kind === "template" && !v.isTemplateVariable) return false
      if (kind === "custom" && !isCustom(v)) return false
      if (q && !`${v.key} ${variableLabel(v, t, te)}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [localList, kind, query, t, te])
  const gameVariables = useMemo(
    () => localList.filter((v) => !isCustom(v)),
    [localList]
  )
  const customVariables = useMemo(() => kindFiltered.filter(isCustom), [kindFiltered])

  const kindItems = useMemo(
    () => ({
      "": t("server.startup.allVariables"),
      managed: t("server.startup.kindManaged"),
      template: t("server.startup.kindTemplate"),
      custom: t("server.startup.kindCustom"),
    }),
    [t]
  )

  const reload = useCallback(() => {
    void variables.refetch()
    void policyQuery.refetch()
    void server.refetch()
  }, [variables, policyQuery, server])

  const applyRuntime = useCallback((next: StartupRuntime | null) => {
    if (next) setRuntime(next)
  }, [])

  const addVariable = useCallback(() => {
    if (!newKey.trim() || keyError) return
    const key = newKey.trim()
    const id = `new:${key}`
    setLocalList((current) =>
      current.some((v) => v.id === id)
        ? current
        : [
            ...current,
            {
              id,
              key,
              value: newValue,
              isManaged: false,
              isTemplateVariable: false,
            },
          ]
    )
    setValues((current) => ({ ...current, [key]: newValue }))
    setNewKey("")
    setNewValue("")
  }, [keyError, newKey, newValue])

  const openDetail = useCallback(
    async (variable: ServerVariable) => {
      setDetailVariable(variable)
      if (variable.id.startsWith("new:")) return
      setDetailLoading(true)
      try {
        const detail = await serversApi.variableDetail(uuid, variable.id)
        setDetailVariable((current) =>
          current && current.id === detail.id ? { ...current, ...detail } : current
        )
      } catch {
        toast.add({ type: "error", title: t("server.startup.detailLoadFailed") })
      } finally {
        setDetailLoading(false)
      }
    },
    [uuid, t]
  )

  const doSave = useCallback(async () => {
    setSaving(true)
    try {
      if (changedVars.length) {
        const items = changedVars.map((v) => ({
          key: v.key,
          value: values[v.key] ?? "",
        }))
        const result = await serversApi.saveVariables(uuid, items)
        applyRuntime(runtimeFrom(result))
      }
      if (commandDirty) {
        const result = await serversApi.update(uuid, { startup: command.trim() })
        setSavedCommand(result.startup ?? command.trim())
        applyRuntime(runtimeFrom(result))
      }
      if (policyDirty) {
        const result = await serversApi.saveRestartPolicy(uuid, policy)
        setSavedPolicy({ ...policy })
        applyRuntime(runtimeFrom(result))
      }
      setLastSaved(new Date().toISOString())
      setLocalList((current) => current.filter((v) => !v.id.startsWith("new:")))
      await variables.refetch()
      toast.add({
        type: "success",
        title: t(
          runtime?.runtimeApplied
            ? "server.startup.savedAndSynced"
            : "server.startup.saved"
        ),
      })
      setConfirm(null)
    } catch (cause) {
      toast.add({
        type: "error",
        title: errorMessage(cause, "server.startup.saveFailed", t),
      })
    } finally {
      setSaving(false)
    }
  }, [changedVars, values, uuid, commandDirty, command, policyDirty, policy, applyRuntime, variables, runtime, t])

  const doReset = useCallback(() => {
    if (confirm === "resetOne" && resetTarget) {
      setValue(resetTarget.key, savedValues[resetTarget.key] ?? "")
    } else {
      const snap: Record<string, string> = {}
      for (const v of localList) {
        if (!v.id.startsWith("new:")) snap[v.key] = savedValues[v.key] ?? ""
      }
      setValues(snap)
      setCommand(savedCommand)
      setPolicy({ ...savedPolicy })
      setLocalList((current) => current.filter((v) => !v.id.startsWith("new:")))
    }
    setConfirm(null)
    setResetTarget(null)
  }, [confirm, resetTarget, savedValues, setValue, localList, savedCommand, savedPolicy])

  const doDelete = useCallback(async () => {
    if (!deleteTarget) return
    try {
      if (deleteTarget.id.startsWith("new:")) {
        setLocalList((current) => current.filter((v) => v.id !== deleteTarget.id))
      } else {
        await serversApi.deleteVariable(uuid, deleteTarget.id)
        await variables.refetch()
      }
      toast.add({ type: "success", title: t("server.startup.variableDeleted") })
      setDetailVariable(null)
      setConfirm(null)
    } catch (cause) {
      toast.add({
        type: "error",
        title: errorMessage(cause, "server.startup.deleteFailed", t),
      })
    }
  }, [deleteTarget, uuid, variables, t])

  const doSync = useCallback(async () => {
    if (!editable) {
      toast.add({ type: "error", title: t("server.startup.noPermissionSync") })
      return
    }
    try {
      const result = await serversApi.syncVariables(uuid)
      applyRuntime(runtimeFrom(result))
      await variables.refetch()
      const next = runtimeFrom(result)
      if (next?.runtimeApplied) {
        toast.add({ type: "success", title: t("server.startup.runtimeSynced") })
      } else if (next?.runtimeNeeded) {
        toast.add({ type: "error", title: t("server.startup.runtimeSyncFailed", { detail: "" }) })
      } else {
        toast.add({ type: "info", title: t("server.startup.noRuntime") })
      }
    } catch (cause) {
      toast.add({
        type: "error",
        title: errorMessage(cause, "server.startup.syncFailed", t),
      })
    }
  }, [editable, uuid, variables, applyRuntime, t])

  const syncState = runtime?.hasRuntimeErrors
    ? "server.startup.needsAttention"
    : runtime?.runtimeApplied
      ? "server.startup.synced"
      : "server.startup.controlPlaneOnly"

  const renderValueRow = (variable: ServerVariable, compact = false) => {
    const locked = isLocked(variable)
    const changed = changedVars.some((v) => v.key === variable.key)
    const errors = valueErrors[variable.key] ?? []
    const rule = ruleHint(variable, t)
    const label = variableLabel(variable, t, te)
    const description = variableDescription(variable, t, te)
    if (compact) {
      return (
        <div key={variable.id} className="flex flex-col gap-1.5" data-testid="startup-variable-row">
          <div className="flex flex-wrap items-center gap-2">
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    className="flex items-center gap-1 text-left text-sm font-medium hover:underline"
                    onClick={() => void openDetail(variable)}
                  />
                }
              >
                {label}
              </TooltipTrigger>
              <TooltipContent>
                {t("server.startup.envKeyTooltip", { key: variable.key })}
              </TooltipContent>
            </Tooltip>
            {locked && (
              <Tooltip>
                <TooltipTrigger render={<LockKeyholeIcon className="size-3.5 text-muted-foreground" />}>
                  {t("server.startup.protectedVariable")}
                </TooltipTrigger>
                <TooltipContent>{t("server.startup.lockedHint")}</TooltipContent>
              </Tooltip>
            )}
            {changed && <Badge variant="secondary">{t("server.startup.changedTag")}</Badge>}
          </div>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
          {rule && <p className="text-xs text-muted-foreground">{rule}</p>}
          <VariableControl
            variable={variable}
            value={values[variable.key] ?? ""}
            disabled={!editable || locked}
            onChange={(value) => setValue(variable.key, value)}
            testId="startup-variable-name"
          />
          {errors.length > 0 && (
            <p className="text-xs text-destructive">{errors.join(" · ")}</p>
          )}
        </div>
      )
    }
    return (
      <div
        key={variable.id}
        className={cn(
          "flex flex-col gap-1.5 rounded-lg border p-3 text-sm",
          locked && "bg-muted/40",
          changed && "border-primary/50"
        )}
        data-testid="startup-variable-row"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="flex items-center gap-1 font-medium hover:underline"
            onClick={() => void openDetail(variable)}
          >
            <KeyRoundIcon className="size-3.5 text-muted-foreground" />
            {label}
          </button>
          <span className="font-mono text-xs text-muted-foreground">{variable.key}</span>
          {locked && (
            <Badge variant="outline">{t("server.startup.protectedVariable")}</Badge>
          )}
          {changed && <Badge variant="secondary">{t("server.startup.changedTag")}</Badge>}
        </div>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
        {rule && <p className="text-xs text-muted-foreground">{rule}</p>}
        <VariableControl
          variable={variable}
          value={values[variable.key] ?? ""}
          disabled={!editable || locked}
          onChange={(value) => setValue(variable.key, value)}
          testId="startup-variable-input"
        />
        {errors.length > 0 && (
          <p className="text-xs text-destructive">{errors.join(" · ")}</p>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4" data-testid="startup-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.startup.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.startup.description")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={variables.isFetching || policyQuery.isFetching}
                  onClick={reload}
                  aria-label={t("server.startup.refresh")}
                />
              }
            >
              <RefreshCwIcon />
            </TooltipTrigger>
            <TooltipContent>{t("server.startup.refresh")}</TooltipContent>
          </Tooltip>
        </div>
      </div>

      {installBusy && (
        <Alert data-testid="startup-lifecycle-locked">
          <InfoIcon />
          <AlertDescription>{t("install.featureLocked")}</AlertDescription>
        </Alert>
      )}
      {!editable && !installBusy && (
        <Alert data-testid="startup-read-only">
          <InfoIcon />
          <AlertDescription>{t("server.startup.readOnly")}</AlertDescription>
        </Alert>
      )}
      {Object.keys(valueErrors).length > 0 && (
        <Alert variant="destructive" data-testid="startup-variable-rule-errors">
          <TriangleAlertIcon />
          <AlertTitle>{t("server.startup.detailValidation")}</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4">
              {Object.values(valueErrors)
                .flat()
                .map((message, index) => (
                  <li key={index}>{message}</li>
                ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      {runtime?.hasRuntimeErrors && (
        <Alert data-testid="startup-runtime-errors">
          <TriangleAlertIcon />
          <AlertDescription className="flex flex-wrap items-center gap-2">
            <span>{t("server.startup.runtimeNeedsSupport")}</span>
            <Button
              size="sm"
              variant="outline"
              disabled={!editable}
              onClick={() => void doSync()}
              data-testid="startup-runtime-retry"
            >
              <RotateCcwIcon />
              {t("server.startup.runtimeAction")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {runtime && (
        <div
          className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border bg-muted/30 px-3 py-2 text-xs text-muted-foreground"
          data-testid="startup-runtime-summary"
        >
          <span className="flex items-center gap-1">
            <span>{t("server.startup.syncState")}:</span>
            <span className="text-foreground">{t(syncState as MessageKey)}</span>
          </span>
          <span className="flex items-center gap-1">
            <span>{t("server.startup.changedKeys")}:</span>
            <span className="font-mono text-foreground">
              {runtime.changedKeys?.join(", ") || "-"}
            </span>
          </span>
          <span className="flex items-center gap-1">
            <span>{t("server.startup.variableCount")}:</span>
            <span className="text-foreground">
              {t("server.startup.variablesCount", {
                count: runtime.variableCount ?? localList.length,
              })}
            </span>
          </span>
          {lastSaved && (
            <span className="flex items-center gap-1">
              <span>{t("server.startup.lastSaved")}:</span>
              <span className="text-foreground">{formatDateTime(lastSaved)}</span>
            </span>
          )}
        </div>
      )}

      {variables.isLoading && localList.length === 0 ? (
        <div className="flex items-center justify-center py-10">
          <Spinner />
        </div>
      ) : variables.isError && localList.length === 0 ? (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertDescription>{t("server.startup.loadFailed")}</AlertDescription>
        </Alert>
      ) : (
        <>
          <Card data-testid="startup-variable-group-game">
            <CardHeader className="gap-2">
              <CardTitle>{t("server.startup.groupGameSettings")}</CardTitle>
              <CardDescription>{t("server.startup.gameSettingsHint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {gameVariables.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("server.startup.empty")}</p>
              ) : (
                <div className="flex flex-col gap-3" data-testid="startup-fields">
                  {gameVariables.map((variable) => renderValueRow(variable, true))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card data-testid="startup-restart-policy-panel">
            <CardHeader className="gap-2">
              <CardTitle>{t("server.startup.restartPolicyTitle")}</CardTitle>
              <CardDescription>{t("server.startup.restartPolicyHint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {policyQuery.isLoading ? (
                <Spinner />
              ) : (
                <>
                  <label className="flex items-center justify-between gap-4 text-sm">
                    <span>{t("server.startup.restartPolicyEnabled")}</span>
                    <Switch
                      checked={policy.crashAutoRestart}
                      disabled={!editable}
                      onCheckedChange={(checked) =>
                        setPolicy((current) => ({ ...current, crashAutoRestart: checked }))
                      }
                      data-testid="startup-restart-policy-enabled"
                    />
                  </label>
                  <Collapsible open={restartAdvanced} onOpenChange={setRestartAdvanced}>
                    <CollapsibleTrigger
                      render={
                        <Button
                          variant="ghost"
                          className="w-full justify-start gap-2"
                          data-testid="startup-disclosure"
                        />
                      }
                    >
                      {restartAdvanced ? <ChevronDownIcon /> : <ChevronRightIcon />}
                      {t("server.startup.restartAdvanced")}
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div
                        className="flex flex-col gap-3 pt-3"
                        data-testid="startup-restart-advanced"
                      >
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="flex flex-col gap-1.5 text-sm">
                            <span>{t("server.startup.restartPolicyInterval")}</span>
                            <Input
                              type="number"
                              min={MIN_INTERVAL}
                              max={MAX_INTERVAL}
                              step={30}
                              value={policy.minIntervalSeconds}
                              disabled={!editable || !policy.crashAutoRestart}
                              onChange={(event) =>
                                setPolicy((current) => ({
                                  ...current,
                                  minIntervalSeconds: Number(event.target.value),
                                }))
                              }
                              data-testid="startup-restart-policy-interval"
                            />
                            <span className="text-xs text-muted-foreground">
                              {t("server.startup.restartPolicyIntervalHint", { min: MIN_INTERVAL })}
                            </span>
                          </label>
                          <label className="flex flex-col gap-1.5 text-sm">
                            <span>{t("server.startup.restartPolicyPerHour")}</span>
                            <Input
                              type="number"
                              min={MIN_PER_HOUR}
                              max={MAX_PER_HOUR}
                              value={policy.maxRestartsPerHour}
                              disabled={!editable || !policy.crashAutoRestart}
                              onChange={(event) =>
                                setPolicy((current) => ({
                                  ...current,
                                  maxRestartsPerHour: Number(event.target.value),
                                }))
                              }
                              data-testid="startup-restart-policy-per-hour"
                            />
                            <span className="text-xs text-muted-foreground">
                              {t("server.startup.restartPolicyPerHourHint", { max: MAX_PER_HOUR })}
                            </span>
                          </label>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {t("server.startup.restartPolicyLoopNote", { max: MAX_PER_HOUR })}
                        </p>
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                </>
              )}
            </CardContent>
          </Card>

            <Card data-testid="startup-advanced-toggle">
              <CardHeader className="gap-2">
                <CardTitle>{t("server.startup.advancedSettings")}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2" data-testid="startup-command-panel">
                    <div className="flex items-center gap-2">
                      <Label>{t("server.startup.commandLabel")}</Label>
                      <Tooltip>
                        <TooltipTrigger render={<InfoIcon className="size-3.5 text-muted-foreground" />}>
                          {t("server.startup.commandHintDetail", {
                            SERVER_MEMORY: "{{SERVER_MEMORY}}",
                            SERVER_PORT: "{{SERVER_PORT}}",
                          })}
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs whitespace-normal">
                          {t("server.startup.commandHintDetail", {
                            SERVER_MEMORY: "{{SERVER_MEMORY}}",
                            SERVER_PORT: "{{SERVER_PORT}}",
                          })}
                        </TooltipContent>
                      </Tooltip>
                    </div>
                    <p className="text-xs text-muted-foreground">{t("server.startup.commandHint")}</p>
                    <Textarea
                      value={command}
                      disabled={!editable}
                      rows={3}
                      className="font-mono"
                      placeholder={t("server.startup.commandPlaceholder", {
                        SERVER_MEMORY: "{{SERVER_MEMORY}}",
                      })}
                      onChange={(event) => setCommand(event.target.value)}
                      data-testid="startup-command-input"
                    />
                    {commandErrors.length > 0 && (
                      <Alert variant="destructive" data-testid="startup-command-errors">
                        <TriangleAlertIcon />
                        <AlertDescription>{commandErrors.join(" · ")}</AlertDescription>
                      </Alert>
                    )}
                  </div>

                  <Separator />

                  <div className="flex flex-col gap-3" data-testid="startup-custom">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-col gap-1">
                        <h3 className="text-sm font-medium">
                          {t("server.startup.groupCustomOverrides")}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          {t("server.startup.customVariablesHint")}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setFilterOpen((open) => !open)}
                        data-testid="startup-filter-toggle"
                      >
                        <SearchIcon />
                        {t("server.startup.search")}
                      </Button>
                    </div>
                    {filterOpen && (
                      <div className="flex flex-wrap items-center gap-2" data-testid="startup-filter-toggle-panel">
                        <Input
                          value={query}
                          className="w-48"
                          placeholder={t("server.startup.searchPlaceholder")}
                          onChange={(event) => setQuery(event.target.value)}
                          data-testid="startup-variable-query"
                        />
                        <Select
                          value={kind}
                          items={kindItems}
                          onValueChange={(value) => setKind(value ?? "")}
                        >
                          <SelectTrigger className="w-36" data-testid="startup-variable-kind-filter">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="">{t("server.startup.allVariables")}</SelectItem>
                            <SelectItem value="managed">{t("server.startup.kindManaged")}</SelectItem>
                            <SelectItem value="template">{t("server.startup.kindTemplate")}</SelectItem>
                            <SelectItem value="custom">{t("server.startup.kindCustom")}</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setQuery(query.trim())}
                          data-testid="startup-variable-search"
                        >
                          <SearchIcon />
                          {t("server.startup.search")}
                        </Button>
                      </div>
                    )}
                    <div className="grid gap-2 sm:grid-cols-[16rem_1fr_auto]" data-testid="startup-add-row">
                      <Input
                        value={newKey}
                        className="font-mono"
                        placeholder={t("server.startup.keyPlaceholder")}
                        disabled={!editable}
                        onChange={(event) => setNewKey(event.target.value.toUpperCase())}
                        data-testid="startup-new-key"
                      />
                      <Input
                        value={newValue}
                        placeholder={t("server.startup.valuePlaceholder")}
                        disabled={!editable}
                        onChange={(event) => setNewValue(event.target.value)}
                        data-testid="startup-new-value"
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!editable || !newKey.trim() || Boolean(keyError)}
                        onClick={addVariable}
                        data-testid="startup-add-variable"
                      >
                        <PlusIcon />
                        {t("server.startup.addVariable")}
                      </Button>
                    </div>
                    {keyError && <p className="text-xs text-destructive">{keyError}</p>}
                    <div className="rounded-lg border" data-testid="startup-variable-table">
                      {customVariables.length === 0 ? (
                        <p className="p-3 text-sm text-muted-foreground">
                          {t("server.startup.empty")}
                        </p>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-[16rem]">
                                {t("server.startup.colKey")}
                              </TableHead>
                              <TableHead>{t("server.startup.colValue")}</TableHead>
                              <TableHead className="w-[11rem]">
                                {t("server.startup.colUpdated")}
                              </TableHead>
                              <TableHead className="w-[5rem] text-right">
                                {t("server.startup.detail")}
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {customVariables.map((variable) => {
                              const locked = isLocked(variable)
                              const changed = changedVars.some((v) => v.key === variable.key)
                              const errors = valueErrors[variable.key] ?? []
                              const rule = ruleHint(variable, t)
                              const label = variableLabel(variable, t, te)
                              return (
                                <TableRow key={variable.id} data-testid="startup-variable-row">
                                  <TableCell>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-medium">{label}</span>
                                      {label !== variable.key && (
                                        <code className="text-xs text-muted-foreground">
                                          {variable.key}
                                        </code>
                                      )}
                                      {locked && (
                                        <Badge variant="outline">
                                          {t("server.startup.protectedVariable")}
                                        </Badge>
                                      )}
                                      {changed && (
                                        <Badge variant="secondary">
                                          {t("server.startup.changedTag")}
                                        </Badge>
                                      )}
                                    </div>
                                    {rule && (
                                      <p className="text-xs text-muted-foreground">{rule}</p>
                                    )}
                                    {errors.length > 0 && (
                                      <p className="text-xs text-destructive">
                                        {errors.join(" · ")}
                                      </p>
                                    )}
                                  </TableCell>
                                  <TableCell className="min-w-[12rem]">
                                    <VariableControl
                                      variable={variable}
                                      value={values[variable.key] ?? ""}
                                      disabled={!editable || locked}
                                      onChange={(value) => setValue(variable.key, value)}
                                      testId="startup-variable-input"
                                    />
                                  </TableCell>
                                  <TableCell className="text-xs text-muted-foreground">
                                    {variable.updatedAt ? formatDateTime(variable.updatedAt) : "-"}
                                  </TableCell>
                                  <TableCell>
                                    <div className="flex items-center justify-end gap-1">
                                      <Tooltip>
                                        <TooltipTrigger
                                          render={
                                            <Button
                                              variant="ghost"
                                              size="icon-sm"
                                              onClick={() => void openDetail(variable)}
                                              aria-label={t("server.startup.detail")}
                                              data-testid="startup-variable-detail"
                                            />
                                          }
                                        >
                                          <EyeIcon />
                                        </TooltipTrigger>
                                        <TooltipContent>{t("server.startup.detail")}</TooltipContent>
                                      </Tooltip>
                                      <Tooltip>
                                        <TooltipTrigger
                                          render={
                                            <Button
                                              variant="ghost"
                                              size="icon-sm"
                                              disabled={!editable}
                                              onClick={() => {
                                                setDeleteTarget(variable)
                                                setConfirm("delete")
                                              }}
                                              aria-label={t("server.startup.delete")}
                                              data-testid="startup-variable-delete"
                                            />
                                          }
                                        >
                                          <Trash2Icon />
                                        </TooltipTrigger>
                                        <TooltipContent>{t("server.startup.delete")}</TooltipContent>
                                      </Tooltip>
                                    </div>
                                  </TableCell>
                                </TableRow>
                              )
                            })}
                          </TableBody>
                        </Table>
                      )}
                    </div>
                  </div>
              </CardContent>
            </Card>
        </>
      )}

      {changedCount > 0 && (
        <div
          className="sticky bottom-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-popover p-3 shadow-lg"
          data-testid="startup-save-bar"
        >
          <span className="text-sm font-medium">
            {t("server.startup.changedCount", { count: changedCount })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => {
                setResetTarget(null)
                setConfirm("reset")
              }}
              data-testid="startup-reset-changes"
            >
              <RotateCcwIcon />
              {t("server.startup.resetChanges")}
            </Button>
            <Button
              size="sm"
              disabled={!canSave}
              onClick={() => setConfirm("save")}
              data-testid="startup-save-variables"
            >
              {saving ? <Spinner /> : <SaveIcon />}
              {t("server.startup.saveVariables")}
            </Button>
          </div>
        </div>
      )}

      {/* Variable detail */}
      <Dialog
        open={Boolean(detailVariable)}
        onOpenChange={(open) => {
          if (!open) setDetailVariable(null)
        }}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("server.startup.detailTitle")}</DialogTitle>
            <DialogDescription>{detailVariable?.key}</DialogDescription>
          </DialogHeader>
          {detailVariable && (
            <div className="flex flex-col gap-3 text-sm">
              {detailLoading && <Spinner />}
              <div className="grid grid-cols-[8rem_1fr] gap-2">
                <span className="text-muted-foreground">{t("server.startup.detailKind")}</span>
                <span>{ruleType(detailVariable)}</span>
                <span className="text-muted-foreground">{t("server.startup.detailRule")}</span>
                <span className="font-mono text-xs">{ruleDisplay(detailVariable, t)}</span>
                <span className="text-muted-foreground">{t("server.startup.detailDescription")}</span>
                <span>{variableDescription(detailVariable, t, te) || "-"}</span>
                <span className="text-muted-foreground">{t("server.startup.editable")}</span>
                <span>
                  {isLocked(detailVariable)
                    ? t("server.startup.no")
                    : t("server.startup.yes")}
                </span>
                <span className="text-muted-foreground">{t("server.startup.whatThisMeans")}</span>
                <span>
                  {detailVariable.isManaged
                    ? t("server.startup.meaningManaged")
                    : detailVariable.isTemplateVariable
                      ? t("server.startup.meaningTemplate", {
                          rule: ruleDisplay(detailVariable, t),
                        })
                      : t("server.startup.meaningCustom")}
                </span>
                {detailVariable.createdAt && (
                  <>
                    <span className="text-muted-foreground">{t("server.startup.created")}</span>
                    <span>{formatDateTime(detailVariable.createdAt)}</span>
                  </>
                )}
                {detailVariable.updatedAt && (
                  <>
                    <span className="text-muted-foreground">{t("server.startup.updated")}</span>
                    <span>{formatDateTime(detailVariable.updatedAt)}</span>
                  </>
                )}
              </div>
              <Separator />
              <div className="flex flex-col gap-1.5">
                <span className="text-xs text-muted-foreground">
                  {t("server.startup.currentValue")}
                </span>
                <VariableControl
                  variable={detailVariable}
                  value={values[detailVariable.key] ?? ""}
                  disabled={!editable || isLocked(detailVariable)}
                  onChange={(value) => setValue(detailVariable.key, value)}
                />
                <span className="text-xs text-muted-foreground">
                  {t("server.startup.savedValue")}: {savedValues[detailVariable.key] ?? "-"}
                </span>
              </div>
              <DialogFooter className="flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={
                    !editable ||
                    !changedVars.some((v) => v.key === detailVariable.key)
                  }
                  onClick={() => {
                    setResetTarget(detailVariable)
                    setConfirm("resetOne")
                  }}
                >
                  {t("server.startup.resetChanges")}
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={!editable || !isCustom(detailVariable)}
                  onClick={() => {
                    setDeleteTarget(detailVariable)
                    setConfirm("delete")
                  }}
                >
                  <Trash2Icon />
                  {t("server.startup.delete")}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Save confirm */}
      <Dialog
        open={confirm === "save"}
        onOpenChange={(open) => {
          if (!open) setConfirm(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.startup.saveTitle")}</DialogTitle>
            <DialogDescription>{t("server.startup.saveWarning")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 text-sm">
            <span>{t("server.startup.changedVariables")}:</span>
            <ul className="max-h-40 list-disc overflow-y-auto pl-4 text-xs">
              {changedVars.slice(0, 8).map((variable) => (
                <li key={variable.id} className="font-mono">
                  {variable.key}: {savedValues[variable.key] ?? "-"} →{" "}
                  {values[variable.key] ?? ""}
                </li>
              ))}
              {changedVars.length > 8 && (
                <li>{t("server.startup.moreChanges", { count: changedVars.length - 8 })}</li>
              )}
              {commandDirty && <li>startup → {command.trim()}</li>}
              {policyDirty && <li>restart-policy → {JSON.stringify(policy)}</li>}
            </ul>
            <p className="text-xs text-muted-foreground">
              {t("server.startup.runtimeEffectDesc")}
            </p>
            <p className="text-xs text-muted-foreground">{t("server.startup.noRestart")}</p>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" disabled={saving} onClick={() => setConfirm(null)}>
              {t("server.startup.keepEditing")}
            </Button>
            <Button size="sm" disabled={saving} onClick={() => void doSave()}>
              {saving ? <Spinner /> : <SaveIcon />}
              {t("server.startup.saveVariables")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset confirm */}
      <Dialog
        open={confirm === "reset" || confirm === "resetOne"}
        onOpenChange={(open) => {
          if (!open) setConfirm(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.startup.resetTitle")}</DialogTitle>
            <DialogDescription>
              {confirm === "resetOne"
                ? t("server.startup.resetOneWarning")
                : t("server.startup.resetWarning")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setConfirm(null)}>
              {t("server.startup.keepEditing")}
            </Button>
            <Button variant="destructive" size="sm" onClick={doReset}>
              {t("server.startup.resetConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog
        open={confirm === "delete"}
        onOpenChange={(open) => {
          if (!open) setConfirm(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.startup.removeTitle")}</DialogTitle>
            <DialogDescription>{t("server.startup.removeWarning")}</DialogDescription>
          </DialogHeader>
          <p className="text-sm font-mono">{deleteTarget?.key}</p>
          <p className="text-xs text-muted-foreground">
            {t("server.startup.removeRuntimeNote")}
          </p>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setConfirm(null)}>
              {t("common.cancel")}
            </Button>
            <Button variant="destructive" size="sm" onClick={() => void doDelete()}>
              <Trash2Icon />
              {t("server.startup.deleteVariable")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
