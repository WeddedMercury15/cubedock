import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import {
  ActivityIcon,
  ArchiveIcon,
  BotIcon,
  CalendarClockIcon,
  CameraIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  FileTextIcon,
  KeyRoundIcon,
  NetworkIcon,
  PuzzleIcon,
  RefreshCwIcon,
  SlidersHorizontalIcon,
  SearchIcon,
  TerminalIcon,
  UserIcon,
  UsersIcon,
  ZapIcon,
} from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import type { TFunction } from "i18next"

import { useI18n, type MessageKey } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import type { ActivityLog } from "@/lib/api/types"
import {
  activityLabel,
  activityMetadata,
  activitySummary,
  activityTone,
  actorLabel,
  type ActivityTone,
} from "@/lib/activity"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 50

const RANGE_OPTIONS = [
  { value: "all", label: "rangeAll" },
  { value: "1h", label: "rangeHour" },
  { value: "24h", label: "range24h" },
  { value: "7d", label: "range7d" },
  { value: "custom", label: "rangeCustom" },
] as const

type Range = (typeof RANGE_OPTIONS)[number]["value"]

type Filters = {
  q: string
  action: string
  actor: string
  range: Range
  since: string
  until: string
}

const DEFAULT_FILTERS: Filters = {
  q: "",
  action: "",
  actor: "",
  range: "7d",
  since: "",
  until: "",
}

const TONE_ICON_CLASS: Record<ActivityTone, string> = {
  error: "bg-destructive/10 text-destructive",
  warning: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  success: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  info: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
}

function toISO(value: string) {
  if (!value) {
    return undefined
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

function rangeStart(filters: Filters) {
  if (filters.range === "custom") {
    return toISO(filters.since)
  }
  if (filters.range === "all") {
    return undefined
  }
  const hours =
    filters.range === "1h" ? 1 : filters.range === "24h" ? 24 : 24 * 7
  return new Date(Date.now() - hours * 3600 * 1000).toISOString()
}

function rangeEnd(filters: Filters) {
  if (filters.range !== "custom") {
    return undefined
  }
  return toISO(filters.until)
}

function hasFilters(filters: Filters) {
  return Boolean(
    filters.q.trim() ||
    filters.action.trim() ||
    filters.actor.trim() ||
    filters.range !== "7d"
  )
}

function pickIcon(action: string | undefined) {
  const value = action ?? ""
  if (
    value.startsWith("power") ||
    value.includes("start") ||
    value.includes("stop") ||
    value.includes("restart")
  ) {
    return ZapIcon
  }
  if (value.includes("file")) {
    return FileTextIcon
  }
  if (value.includes("backup")) {
    return ArchiveIcon
  }
  if (value.includes("snapshot")) {
    return CameraIcon
  }
  if (value.includes("plugin")) {
    return PuzzleIcon
  }
  if (value.includes("schedule")) {
    return CalendarClockIcon
  }
  if (value.includes("network") || value.includes("allocation")) {
    return NetworkIcon
  }
  if (value.includes("subuser") || value.includes("member")) {
    return UsersIcon
  }
  if (
    value.includes("auth") ||
    value.includes("login") ||
    value.includes("token")
  ) {
    return KeyRoundIcon
  }
  if (value.includes("ai")) {
    return BotIcon
  }
  if (value.includes("command") || value.includes("console")) {
    return TerminalIcon
  }
  return ActivityIcon
}

function stringify(value: unknown): string {
  if (value === undefined || value === null || value === "") {
    return ""
  }
  if (typeof value === "string") {
    return value.trim()
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value)
  }
  if (Array.isArray(value)) {
    return value.map((item) => stringify(item)).filter(Boolean).join(", ")
  }
  return ""
}

function displayActor(t: TFunction<"translation">, entry: ActivityLog) {
  const raw = (entry.actorLabel || entry.username || "").trim()
  if (raw === "system" || raw === "ai" || raw === "billing") {
    return actorLabel(t, raw)
  }
  if (raw && raw !== "user") {
    return raw
  }
  if (entry.actorType === "ai") {
    return actorLabel(t, "ai")
  }
  if (entry.actorType === "billing") {
    return actorLabel(t, "billing")
  }
  if (entry.actorType === "system" || !entry.user) {
    return actorLabel(t, "system")
  }
  return entry.username || entry.user || actorLabel(t, "system")
}

function displayRowSummary(t: TFunction<"translation">, entry: ActivityLog) {
  return sanitizeSummary(
    t,
    stringify(entry.resultSummary) || stringify(entry.error)
  )
}

function displaySummary(t: TFunction<"translation">, entry: ActivityLog) {
  return sanitizeSummary(t, activitySummary(entry))
}

function sanitizeSummary(t: TFunction<"translation">, raw: string) {
  const value = raw.trim()
  if (!value || value === "—") {
    return ""
  }
  if (value.startsWith("reason:")) {
    return t(`server.activity.reasons.${value.slice(7)}` as MessageKey, {
      defaultValue: "",
    })
  }
  if (
    (/→|->/.test(value) &&
      /(running|offline|starting|stopping)/i.test(value)) ||
    /^[a-z][a-z0-9]*(_[a-z0-9]+)+$/.test(value) ||
    /process is already running/i.test(value)
  ) {
    return ""
  }
  return value
}

export function ServerActivityPage() {
  const { t, language } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const [draft, setDraft] = useState<Filters>(DEFAULT_FILTERS)
  const [applied, setApplied] = useState<Filters>(DEFAULT_FILTERS)
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<ActivityLog | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const activity = useQuery({
    queryKey: ["server", uuid, "activity", applied, page],
    queryFn: () =>
      serversApi.activity(uuid, {
        q: applied.q.trim() || undefined,
        action: applied.action.trim() || undefined,
        actor: applied.actor.trim() || undefined,
        since: rangeStart(applied),
        until: rangeEnd(applied),
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      }),
    enabled: Boolean(uuid),
  })

  const detail = useQuery({
    queryKey: ["server", uuid, "activity", "detail", selected?.id],
    queryFn: () => serversApi.activityDetail(uuid, selected!.id),
    enabled: Boolean(uuid && selected?.id),
  })

  function apply(next: Filters) {
    setDraft(next)
    setApplied(next)
    setPage(0)
  }

  function reset() {
    apply(DEFAULT_FILTERS)
  }

  const rows = activity.data?.results ?? []
  const total = activity.data?.count ?? rows.length
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const rangeLabel = t(
    `server.activity.${RANGE_OPTIONS.find((item) => item.value === applied.range)?.label ?? "range7d"}` as MessageKey
  )
  const filtered = hasFilters(applied)
  const activeFilterCount =
    (applied.action.trim() ? 1 : 0) +
    (applied.actor.trim() ? 1 : 0) +
    (applied.range !== "7d" ? 1 : 0)

  const actionOptions = useMemo(() => {
    const actions = new Set<string>()
    for (const entry of rows) {
      const action = entry.action ?? entry.event
      if (action) {
        actions.add(action)
      }
    }
    if (applied.action) {
      actions.add(applied.action)
    }
    return Array.from(actions).sort()
  }, [rows, applied.action])

  const actionItems = useMemo(() => {
    const items: Record<string, string> = {
      all: t("server.activity.allActions"),
    }
    for (const action of actionOptions) {
      items[action] = activityLabel(action, language)
    }
    return items
  }, [actionOptions, language, t])

  const rangeItems = useMemo(
    () =>
      Object.fromEntries(
        RANGE_OPTIONS.map((option) => [
          option.value,
          t(`server.activity.${option.label}` as MessageKey),
        ])
      ),
    [t]
  )

  const groups = useMemo(() => {
    const time = new Intl.DateTimeFormat(language, {
      hour: "2-digit",
      minute: "2-digit",
    })
    const day = new Intl.DateTimeFormat(language, { dateStyle: "medium" })
    const startOfDay = (date: Date) =>
      new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
    const today = startOfDay(new Date())

    const result: {
      key: string
      label: string
      items: { entry: ActivityLog; time: string }[]
    }[] = []
    const index = new Map<string, (typeof result)[number]>()

    for (const entry of rows) {
      const raw = entry.createdAt ?? entry.timestamp
      const date = raw ? new Date(raw) : null
      const valid = date !== null && !Number.isNaN(date.getTime())
      const key = valid ? String(startOfDay(date)) : "unknown"
      let group = index.get(key)
      if (!group) {
        let label = "—"
        if (valid && date) {
          label = day.format(date)
          const diff = Math.round((today - startOfDay(date)) / 86400000)
          if (diff === 0) {
            label = t("server.activity.groupToday")
          } else if (diff === 1) {
            label = t("server.activity.groupYesterday")
          }
        }
        group = { key, label, items: [] }
        index.set(key, group)
        result.push(group)
      }
      group.items.push({
        entry,
        time: valid ? time.format(date) : "—",
      })
    }

    return result
  }, [rows, language, t])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.activity.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.activity.description")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={activity.isFetching}
            onClick={() => void activity.refetch()}
          >
            {activity.isFetching ? <Spinner /> : <RefreshCwIcon />}
            {t("common.refresh")}
          </Button>
          <Button
            variant={filtersOpen ? "secondary" : "outline"}
            size="sm"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <SlidersHorizontalIcon />
            {t("server.activity.filter")}
            {activeFilterCount > 0 && (
              <Badge variant="secondary" className="ml-0.5">
                {activeFilterCount}
              </Badge>
            )}
          </Button>
        </div>
      </div>

      {filtersOpen && (
        <div className="flex flex-col gap-2 rounded-lg border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-56 flex-1">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={draft.q}
                className="pl-8"
                placeholder={t("server.activity.searchPlaceholder")}
                onChange={(event) =>
                  setDraft({ ...draft, q: event.target.value })
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    apply(draft)
                  }
                }}
              />
            </div>
            <Select
              items={actionItems}
              value={draft.action || "all"}
              onValueChange={(value) => {
                const next = {
                  ...draft,
                  action: value === "all" ? "" : (value ?? ""),
                }
                apply(next)
              }}
            >
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">
                    {t("server.activity.allActions")}
                  </SelectItem>
                  {actionOptions.map((action) => (
                    <SelectItem key={action} value={action}>
                      {activityLabel(action, language)}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Input
              value={draft.actor}
              className="w-40"
              placeholder={t("server.activity.actorPlaceholder")}
              onChange={(event) =>
                setDraft({ ...draft, actor: event.target.value })
              }
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  apply(draft)
                }
              }}
            />
            <Select
              items={rangeItems}
              value={draft.range}
              onValueChange={(value) => {
                const next = {
                  ...draft,
                  range: (value ?? "7d") as Range,
                }
                if (next.range === "custom") {
                  setDraft(next)
                } else {
                  apply(next)
                }
              }}
            >
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {RANGE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {t(`server.activity.${option.label}` as MessageKey)}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Button size="sm" onClick={() => apply(draft)}>
              {t("server.activity.search")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!filtered}
              onClick={reset}
            >
              {t("server.activity.reset")}
            </Button>
          </div>
          {draft.range === "custom" && (
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="datetime-local"
                value={draft.since}
                className="w-56"
                onChange={(event) =>
                  setDraft({ ...draft, since: event.target.value })
                }
              />
              <span className="text-sm text-muted-foreground">—</span>
              <Input
                type="datetime-local"
                value={draft.until}
                className="w-56"
                onChange={(event) =>
                  setDraft({ ...draft, until: event.target.value })
                }
              />
            </div>
          )}
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        {t("server.activity.guideHint", {
          range: rangeLabel,
          count: total,
        })}
      </p>

      {activity.isLoading ? (
        <LoadingState />
      ) : activity.isError ? (
        <ErrorState
          message={
            activity.error instanceof Error ? activity.error.message : undefined
          }
          onRetry={() => void activity.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title={
            filtered
              ? t("server.activity.emptyFiltered")
              : t("server.activity.empty")
          }
          description={
            filtered
              ? t("server.activity.emptyFilteredHelp")
              : t("server.activity.emptyHelp")
          }
          action={
            filtered ? (
              <Button variant="outline" size="sm" onClick={reset}>
                {t("server.activity.resetFilters")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="flex flex-col gap-5">
          {groups.map((group) => (
            <section key={group.key} className="flex flex-col gap-2">
              <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {group.label}
              </h2>
              <div className="flex flex-col overflow-hidden rounded-lg border">
                {group.items.map(({ entry, time }) => {
                  const action = entry.action ?? entry.event
                  const tone = activityTone(action)
                  const Icon = pickIcon(action)
                  const summary = displayRowSummary(t, entry)
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      className="flex w-full items-start gap-3 border-b p-3 text-left transition-colors last:border-b-0 hover:bg-muted/50"
                      onClick={() => {
                        setSelected(entry)
                        setDetailOpen(true)
                      }}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
                          TONE_ICON_CLASS[tone]
                        )}
                      >
                        <Icon className="size-4" />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                          <span className="font-medium">
                            {activityLabel(action, language)}
                          </span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {time}
                          </span>
                        </span>
                        {summary && (
                          <span className="line-clamp-2 text-sm text-muted-foreground">
                            {summary}
                          </span>
                        )}
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <UserIcon className="size-3.5" />
                          {displayActor(t, entry)}
                        </span>
                      </span>
                      <ChevronRightIcon className="mt-2 size-4 shrink-0 text-muted-foreground" />
                    </button>
                  )
                })}
              </div>
            </section>
          ))}

          {total > PAGE_SIZE && (
            <div className="flex items-center justify-end gap-2">
              <span className="text-sm text-muted-foreground">
                {t("server.activity.pageOf", {
                  page: page + 1,
                  pages,
                })}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage((value) => Math.max(0, value - 1))}
              >
                <ChevronLeftIcon />
                {t("server.activity.previous")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page + 1 >= pages}
                onClick={() => setPage((value) => value + 1)}
              >
                {t("server.activity.next")}
                <ChevronRightIcon />
              </Button>
            </div>
          )}
        </div>
      )}

      <ActivityDetailDialog
        open={detailOpen}
        entry={detail.data ?? selected}
        error={
          detail.isError && detail.error instanceof Error
            ? detail.error.message
            : undefined
        }
        onClose={() => setDetailOpen(false)}
      />
    </div>
  )
}

function ActivityDetailDialog({
  open,
  entry,
  error,
  onClose,
}: {
  open: boolean
  entry: ActivityLog | null
  error?: string
  onClose: () => void
}) {
  const { t, language } = useI18n()
  const [copied, setCopied] = useState(false)

  const action = entry?.action ?? entry?.event
  const supportId = entry?.supportId || entry?.id
  const summary = entry ? displaySummary(t, entry) : ""
  const meta = entry?.friendlyMeta?.length
    ? entry.friendlyMeta
        .map((item) => ({
          key: item.key ?? "",
          value: stringify(item.value),
        }))
        .filter((item) => item.key && item.value)
    : activityMetadata(entry ?? { id: "" })

  function metaLabel(key: string) {
    return t(`server.activity.meta.${key}` as MessageKey, {
      defaultValue: key,
    })
  }

  async function copySupportId() {
    if (!supportId) {
      return
    }
    try {
      await navigator.clipboard.writeText(supportId)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // ignore clipboard failures
    }
  }

  return (
    <Dialog open={open} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{activityLabel(action, language)}</DialogTitle>
          <DialogDescription>
            {t("server.activity.detailTitle")}
          </DialogDescription>
        </DialogHeader>

        {error && <p className="text-sm text-destructive">{error}</p>}

        {entry && (
          <div className="flex flex-col gap-3 text-sm">
            <DetailRow
              label={t("server.activity.actor")}
              value={displayActor(t, entry)}
            />
            <DetailRow
              label={t("server.activity.time")}
              value={formatDateTime(entry.createdAt ?? entry.timestamp)}
            />
            {summary && (
              <DetailRow label={t("server.activity.result")} value={summary} />
            )}
            {meta.length > 0 && (
              <div className="flex flex-col gap-1.5 rounded-lg border p-3">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("server.activity.metadata")}
                </span>
                {meta.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-start justify-between gap-3 text-xs"
                  >
                    <span className="text-muted-foreground">
                      {metaLabel(item.key)}
                    </span>
                    <span className="min-w-0 truncate text-right">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">
                {t("server.activity.supportId")}
              </span>
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate font-mono text-xs">
                  {supportId || "—"}
                </span>
                {supportId && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("server.activity.copySupportId")}
                    onClick={() => void copySupportId()}
                  >
                    {copied ? <CheckIcon /> : <CopyIcon />}
                  </Button>
                )}
              </span>
            </div>
            <DetailRow
              label={t("server.activity.rawAction")}
              value={action}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function DetailRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="min-w-0 truncate text-right font-mono text-xs">
        {value || "—"}
      </span>
    </div>
  )
}
