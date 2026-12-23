import { useDeferredValue, useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import {
  CheckCheckIcon,
  PlayIcon,
  PlusIcon,
  RotateCwIcon,
  SearchIcon,
  SquareIcon,
  XIcon,
} from "lucide-react"

import { cn } from "cn"
import { easeOutExpo } from "@/lib/motion"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { StatusBadge } from "@/components/status-badge"
import { WorkspaceAnnouncements } from "@/components/workspace-announcements"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { useI18n, type MessageKey } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import type { PowerAction } from "@/lib/api/types"
import { formatCpu, formatDate, formatMemory } from "@/lib/format"

const statuses = [
  "all",
  "running",
  "stopped",
  "starting",
  "stopping",
  "suspended",
  "installing",
  "error",
] as const

export function ServersPage() {
  const { t } = useI18n()
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("all")
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [selectMode, setSelectMode] = useState(false)
  const [batchAction, setBatchAction] = useState<PowerAction | null>(null)
  const reduceMotion = useReducedMotion()
  const deferredSearch = useDeferredValue(search)
  const queryClient = useQueryClient()

  const statusItems = Object.fromEntries(
    statuses.map((value) => [
      value,
      value === "all"
        ? t("common.all")
        : t(`servers.status.${value}` as MessageKey),
    ])
  )

  const query = useQuery({
    queryKey: ["servers", deferredSearch, status],
    queryFn: () =>
      serversApi.list({
        query: deferredSearch.trim() || undefined,
        status: status === "all" ? undefined : status,
      }),
  })

  const rows = query.data?.results ?? []

  const batch = useMutation({
    mutationFn: () =>
      serversApi.batchPower(Array.from(selected), batchAction ?? "start"),
    onSuccess: () => {
      setBatchAction(null)
      exitSelectMode()
      void queryClient.invalidateQueries({ queryKey: ["servers"] })
    },
  })

  function exitSelectMode() {
    setSelectMode(false)
    setSelected(new Set())
  }

  useEffect(() => {
    if (!selectMode) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") exitSelectMode()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [selectMode])

  function toggleSelected(uuid: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(uuid)) {
        next.delete(uuid)
      } else {
        next.add(uuid)
      }
      return next
    })
  }

  function toggleAll() {
    setSelected((current) =>
      current.size === rows.length
        ? new Set()
        : new Set(rows.map((row) => row.uuid))
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <WorkspaceAnnouncements />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {t("servers.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("servers.description")}
          </p>
        </div>
        <Button render={<Link to="/servers/new" />}>
          <PlusIcon data-icon="inline-start" />
          {t("servers.create")}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              if (selectMode) exitSelectMode()
            }}
            placeholder={t("servers.searchPlaceholder")}
            className="pl-8"
          />
        </div>
        <Select
          items={statusItems}
          value={status}
          onValueChange={(value) => {
            setStatus(value ?? "all")
            if (selectMode) exitSelectMode()
          }}
        >
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {statuses.map((value) => (
                <SelectItem key={value} value={value}>
                  {value === "all"
                    ? t("common.all")
                    : t(`servers.status.${value}` as MessageKey)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {rows.length > 0 && (
          <Button
            variant={selectMode ? "secondary" : "outline"}
            onClick={() =>
              selectMode ? exitSelectMode() : setSelectMode(true)
            }
          >
            {selectMode ? (
              <XIcon data-icon="inline-start" />
            ) : (
              <CheckCheckIcon data-icon="inline-start" />
            )}
            {selectMode ? t("servers.doneSelect") : t("servers.select")}
          </Button>
        )}
      </div>

      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState
          message={
            query.error instanceof Error ? query.error.message : undefined
          }
          onRetry={() => void query.refetch()}
        />
      ) : rows.length > 0 ? (
        <div className="relative flex flex-col gap-3">
          <AnimatePresence initial={false} mode="popLayout">
            {selectMode && rows.length > 0 && (
              <motion.div
                key="batch-toolbar"
                layout={!reduceMotion}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : { duration: 0.22, ease: easeOutExpo }
                }
                className="relative z-10 flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm"
              >
                <Checkbox
                  checked={selected.size > 0 && selected.size === rows.length}
                  onCheckedChange={toggleAll}
                  aria-label={t("servers.selectAll")}
                />
                <span className="text-muted-foreground">
                  {selected.size > 0
                    ? t("servers.selectedCount", { count: selected.size })
                    : t("servers.selectAll")}
                </span>
                <AnimatePresence initial={false} mode="wait">
                  {selected.size > 0 && (
                    <motion.div
                      key="batch-actions"
                      initial={
                        reduceMotion ? { opacity: 0 } : { opacity: 0, x: 8 }
                      }
                      animate={{ opacity: 1, x: 0 }}
                      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 8 }}
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : { duration: 0.16, ease: easeOutExpo }
                      }
                      className="ml-auto flex flex-wrap items-center gap-1.5"
                    >
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setBatchAction("start")}
                      >
                        <PlayIcon />
                        {t("servers.batchStart")}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setBatchAction("stop")}
                      >
                        <SquareIcon />
                        {t("servers.batchStop")}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setBatchAction("restart")}
                      >
                        <RotateCwIcon />
                        {t("servers.batchRestart")}
                      </Button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div
            layout={!reduceMotion}
            transition={
              reduceMotion
                ? { duration: 0 }
                : { duration: 0.22, ease: easeOutExpo }
            }
            className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {rows.map((server) => (
              <motion.div
                key={server.uuid}
                layout={!reduceMotion}
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : { duration: 0.22, ease: easeOutExpo }
                }
              >
            <Card
              className={cn(
                "relative flex h-full flex-col transition-colors",
                "hover:bg-accent/50 focus-within:ring-2 focus-within:ring-ring",
                "cursor-pointer",
                selected.has(server.uuid) && "ring-2 ring-ring"
              )}
              onClick={
                selectMode ? () => toggleSelected(server.uuid) : undefined
              }
            >
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center">
                    <motion.span
                      aria-hidden={!selectMode}
                      initial={false}
                      animate={{
                        width: selectMode ? 16 : 0,
                        marginRight: selectMode ? 8 : 0,
                        opacity: selectMode ? 1 : 0,
                      }}
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : { duration: 0.2, ease: easeOutExpo }
                      }
                      className="shrink-0 overflow-hidden"
                      style={{ pointerEvents: selectMode ? "auto" : "none" }}
                    >
                      <Checkbox
                        checked={selected.has(server.uuid)}
                        onCheckedChange={() => toggleSelected(server.uuid)}
                        aria-label={server.name}
                        tabIndex={selectMode ? 0 : -1}
                        className="relative z-10"
                        onClick={(event) => event.stopPropagation()}
                      />
                    </motion.span>
                    {selectMode ? (
                      <span className="truncate">{server.name}</span>
                    ) : (
                      <Link
                        to="/servers/$uuid/console"
                        params={{ uuid: server.uuid }}
                        className="truncate after:absolute after:inset-0 after:content-['']"
                      >
                        {server.name}
                      </Link>
                    )}
                  </span>
                  <StatusBadge status={server.status} />
                </CardTitle>
                <CardDescription>
                  {server.game || server.templateName || "—"} ·{" "}
                  {server.planName ||
                    server.subscriptionSummary?.planName ||
                    t("servers.noPlan")}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4">
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="outline">
                    {formatMemory(server.memoryMb)}
                  </Badge>
                  <Badge variant="outline">{formatMemory(server.diskMb)}</Badge>
                  <Badge variant="outline">
                    {formatCpu(server.cpuPercent)}
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground">
                  {t("servers.expiresAt")} ·{" "}
                  {formatDate(server.subscriptionSummary?.expiresAt)}
                </div>
              </CardContent>
            </Card>
              </motion.div>
            ))}
          </motion.div>
        </div>
      ) : (
        <EmptyState
          title={t("servers.emptyTitle")}
          description={t("servers.emptyDescription")}
          action={
            <Button render={<Link to="/servers/new" />}>
              <PlusIcon data-icon="inline-start" />
              {t("servers.create")}
            </Button>
          }
        />
      )}

      <Dialog
        open={batchAction !== null}
        onOpenChange={(open) => !open && setBatchAction(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {batchAction === "stop"
                ? t("servers.batchStop")
                : batchAction === "restart"
                  ? t("servers.batchRestart")
                  : t("servers.batchStart")}
            </DialogTitle>
            <DialogDescription>
              {t("servers.batchDescription", {
                count: selected.size,
                action:
                  batchAction === "stop"
                    ? t("servers.batchStop")
                    : batchAction === "restart"
                      ? t("servers.batchRestart")
                      : t("servers.batchStart"),
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBatchAction(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={batch.isPending || !batchAction}
              onClick={() => batch.mutate()}
            >
              {batch.isPending && <Spinner />}
              {t("common.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
