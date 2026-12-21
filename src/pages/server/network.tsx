import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CircleCheckIcon,
  CopyIcon,
  GlobeIcon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
  TriangleAlertIcon,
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
import { Input } from "@/components/ui/input"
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
import { toast } from "@/components/ui/toast"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useServer } from "@/hooks/use-server"
import { useI18n, type MessageKey } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import type { DomainGuideRecord, NetworkAllocation } from "@/lib/api/types"
import { formatDate } from "@/lib/format"

const PAGE_SIZES = [25, 50, 100, 250]

const PERMISSION_ALIASES: Record<string, string[]> = {
  "server.network": ["network.write", "network.manage", "server.update"],
}

function errorMessage(cause: unknown, fallback: string) {
  return cause instanceof Error && cause.message ? cause.message : fallback
}

function Fact({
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
      className={`flex min-w-0 items-center gap-2 rounded-md border bg-muted/30 px-3 py-2 ${wide ? "col-span-full" : ""}`}
      data-testid={testid}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="truncate text-sm font-medium" title={value}>
          {value}
        </span>
      </div>
    </div>
  )
}

export function ServerNetworkPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const server = useServer(uuid)

  const permissions = useMemo(() => server.data?.permissions ?? [], [server.data])
  const can = useCallback(
    (permission: string) => {
      if (permissions.includes("*")) return true
      const set = new Set(permissions)
      return set.has(permission) || (PERMISSION_ALIASES[permission] ?? []).some((p) => set.has(p))
    },
    [permissions]
  )
  const canManage = can("server.network")

  const [search, setSearch] = useState("")
  const [purpose, setPurpose] = useState("")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  const network = useQuery({
    queryKey: ["server", uuid, "network", { q: search, purpose, page, pageSize }],
    queryFn: () =>
      serversApi.network(uuid, {
        q: search.trim() || undefined,
        purpose: purpose || undefined,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      }),
    enabled: Boolean(uuid),
  })

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["server", uuid, "network"] })

  const rows = network.data?.results ?? []
  const totalCount = network.data?.count ?? 0
  const totals = network.data?.totals
  const facets = network.data?.facets?.purposes ?? []
  const pinned = network.data?.pinned
  const primary = pinned?.primary ?? null
  const agent = pinned?.agent ?? null
  const pool = network.data?.pool
  const reachability = network.data?.reachability
  const protectedIds = useMemo(
    () => new Set([primary?.id, agent?.id].filter(Boolean) as string[]),
    [primary?.id, agent?.id]
  )
  const releasable = totals?.releasable ?? 0
  const hasFilters = Boolean(search.trim() || purpose)

  const [domainOverride, setDomainOverride] = useState<string | null>(null)
  const primaryKey = primary ? `${primary.id}:${primary.ip}:${primary.port}` : ""
  const lastPrimaryKey = useRef(primaryKey)
  useEffect(() => {
    if (lastPrimaryKey.current !== primaryKey) {
      lastPrimaryKey.current = primaryKey
      setDomainOverride(null)
    }
  }, [primaryKey])

  const gameAddress =
    domainOverride ||
    (primary ? `${primary.displayHost || primary.ip}:${primary.port}` : "-")
  const probeEnabled = useMemo(() => {
    const slug = (server.data?.gameSlug ?? "").trim().toLowerCase()
    const unsupported = new Set([
      "minecraft-bedrock",
      "stardew-valley",
      "dont-starve-together",
      "factorio",
      "unturned",
    ])
    return slug ? !unsupported.has(slug) : true
  }, [server.data?.gameSlug])

  function addressOf(allocation?: NetworkAllocation | null) {
    return allocation ? `${allocation.displayHost || allocation.ip}:${allocation.port}` : "-"
  }

  function purposeLabel(value?: string) {
    if (value === "game") return t("server.networkPage.purposeGame")
    if (value === "agent" || value === "panel") return t("server.networkPage.purposePanel")
    if (value === "extra") return t("server.networkPage.scopeExtra")
    return value || "-"
  }

  function variantFor(value?: string): "default" | "secondary" | "outline" {
    if (value === "game") return "default"
    if (value === "agent" || value === "panel") return "secondary"
    return "outline"
  }

  function canEdit(allocation: NetworkAllocation) {
    return (
      !protectedIds.has(allocation.id) &&
      !["agent", "panel", "game"].includes(allocation.purpose ?? "")
    )
  }

  function canPromote(allocation: NetworkAllocation) {
    return (
      canManage &&
      allocation.id !== primary?.id &&
      allocation.id !== agent?.id &&
      !["agent", "panel"].includes(allocation.purpose ?? "")
    )
  }

  async function copyText(value: string) {
    if (!value || value === "-") return
    try {
      await navigator.clipboard.writeText(value)
      toast.add({ title: t("server.networkPage.domainCopied"), type: "success" })
    } catch {
      toast.add({ title: t("server.network.copyFailed"), type: "error" })
    }
  }

  // ---- Assign dialog ----
  const [assignOpen, setAssignOpen] = useState(false)
  const [assignPurpose, setAssignPurpose] = useState("extra")
  const [assignMode, setAssignMode] = useState<"auto" | "custom">("auto")
  const [startPort, setStartPort] = useState<number | null>(null)
  const [debouncedPort, setDebouncedPort] = useState<number | null>(null)
  const [count, setCount] = useState(1)

  useEffect(() => {
    const id = setTimeout(() => setDebouncedPort(startPort), 350)
    return () => clearTimeout(id)
  }, [startPort])

  const availability = useQuery({
    queryKey: ["server", uuid, "network", "availability", debouncedPort, count],
    queryFn: () =>
      serversApi.networkAvailability(uuid, {
        port: Math.round(debouncedPort as number),
        count,
      }),
    enabled: assignOpen && assignMode === "custom" && debouncedPort !== null && Boolean(uuid),
  })

  const purposeErrors = useMemo(() => {
    const errors: string[] = []
    const value = assignPurpose.trim()
    if (!value) errors.push(t("server.networkPage.purposeRequired"))
    else if (!/^[a-z0-9][a-z0-9_-]{1,31}$/.test(value))
      errors.push(t("server.networkPage.purposeInvalid"))
    if (["game", "agent", "panel"].includes(value))
      errors.push(t("server.networkPage.purposeManaged"))
    if (!canManage) errors.push(t("server.networkPage.noManagePermission"))
    return errors
  }, [assignPurpose, canManage, t])

  const poolUsed = pool?.used ?? 0
  const poolLimit = pool?.limit ?? 0
  const poolPercent = poolLimit > 0 ? Math.min(100, Math.round((poolUsed / poolLimit) * 100)) : 0

  const assign = useMutation({
    mutationFn: () =>
      serversApi.addAllocation(uuid, {
        purpose: assignPurpose.trim() || "extra",
        ...(startPort !== null
          ? { port: Math.round(startPort), count }
          : {}),
      } as { purpose?: string }),
    onSuccess: (data) => {
      const allocated = (data as { allocations?: NetworkAllocation[] }).allocations
      const address = allocated?.length
        ? allocated.map((a) => addressOf(a)).join(", ")
        : addressOf(data as NetworkAllocation)
      toast.add({
        title: t("server.networkPage.assigned", { address }),
        type: "success",
      })
      setAssignOpen(false)
      setAssignPurpose("extra")
      setAssignMode("auto")
      setStartPort(null)
      setCount(1)
      void invalidate()
    },
    onError: (cause) =>
      toast.add({ title: errorMessage(cause, t("server.networkPage.assignFailed")), type: "error" }),
  })

  function openAssign() {
    if (!canManage) {
      toast.add({ title: t("server.networkPage.noManagePermissionToast"), type: "error" })
      return
    }
    setAssignPurpose("extra")
    setAssignMode("auto")
    setStartPort(null)
    setCount(1)
    setAssignOpen(true)
  }

  // ---- Edit dialog ----
  const [editTarget, setEditTarget] = useState<NetworkAllocation | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [editPurpose, setEditPurpose] = useState("")
  const editErrors = useMemo(() => {
    const errors: string[] = []
    const value = editPurpose.trim()
    if (!value) errors.push(t("server.networkPage.purposeRequired"))
    else if (!/^[a-z0-9][a-z0-9_-]{1,31}$/.test(value))
      errors.push(t("server.networkPage.purposeInvalid"))
    if (["game", "agent", "panel"].includes(value))
      errors.push(t("server.networkPage.purposeManaged"))
    if (!canManage) errors.push(t("server.networkPage.noManagePermission"))
    return errors
  }, [editPurpose, canManage, t])

  const edit = useMutation({
    mutationFn: () =>
      serversApi.updateAllocation(uuid, editTarget?.id ?? "", {
        purpose: editPurpose.trim(),
      }),
    onSuccess: () => {
      toast.add({ title: t("server.networkPage.updated"), type: "success" })
      setEditOpen(false)
      void invalidate()
    },
    onError: (cause) =>
      toast.add({ title: errorMessage(cause, t("server.networkPage.updateFailed")), type: "error" }),
  })

  function openEdit(allocation: NetworkAllocation) {
    if (!canEdit(allocation)) {
      toast.add({ title: t("server.networkPage.onlyExtraEditable"), type: "error" })
      return
    }
    setEditTarget(allocation)
    setEditOpen(true)
    setEditPurpose(allocation.purpose ?? "extra")
  }

  // ---- Release dialog ----
  const [releaseTarget, setReleaseTarget] = useState<NetworkAllocation | null>(null)
  const [releaseOpen, setReleaseOpen] = useState(false)
  const release = useMutation({
    mutationFn: () => serversApi.releaseAllocation(uuid, releaseTarget?.id ?? ""),
    onSuccess: () => {
      toast.add({ title: t("server.networkPage.released"), type: "success" })
      setReleaseOpen(false)
      void invalidate()
    },
    onError: (cause) =>
      toast.add({ title: errorMessage(cause, t("server.networkPage.releaseFailed")), type: "error" }),
  })

  function openRelease(allocation: NetworkAllocation) {
    if (!canManage) {
      toast.add({ title: t("server.networkPage.noManagePermissionToast"), type: "error" })
      return
    }
    if (protectedIds.has(allocation.id)) {
      toast.add({ title: t("server.primaryPortsCannotRelease"), type: "error" })
      return
    }
    setReleaseTarget(allocation)
    setReleaseOpen(true)
  }

  // ---- Promote dialog ----
  const [promoteTarget, setPromoteTarget] = useState<NetworkAllocation | null>(null)
  const [promoteOpen, setPromoteOpen] = useState(false)
  const promote = useMutation({
    mutationFn: () => serversApi.promoteAllocation(uuid, promoteTarget?.id ?? ""),
    onSuccess: (data) => {
      const address = addressOf((data as { allocation?: NetworkAllocation }).allocation ?? null)
      toast.add({ title: t("server.gamePortChanged", { address }), type: "success" })
      setPromoteOpen(false)
      void invalidate()
      void queryClient.invalidateQueries({ queryKey: ["server", uuid] })
    },
    onError: (cause) =>
      toast.add({ title: errorMessage(cause, t("server.networkPage.promoteFailed")), type: "error" }),
  })

  function openPromote(allocation: NetworkAllocation) {
    if (!canManage) {
      toast.add({ title: t("server.networkPage.noManagePermissionToast"), type: "error" })
      return
    }
    if (!canPromote(allocation)) {
      toast.add({ title: t("server.networkPage.promoteOnlyExtra"), type: "error" })
      return
    }
    setPromoteTarget(allocation)
    setPromoteOpen(true)
  }

  // ---- Domain guide ----
  const [guideOpen, setGuideOpen] = useState(false)
  const [hostname, setHostname] = useState("")
  const [debouncedHostname, setDebouncedHostname] = useState("")
  const [domainMode, setDomainMode] = useState("cname")
  const [domainError, setDomainError] = useState("")

  useEffect(() => {
    const id = setTimeout(() => setDebouncedHostname(hostname.trim()), 400)
    return () => clearTimeout(id)
  }, [hostname])

  const guide = useQuery({
    queryKey: ["server", uuid, "network", "domain-guide", debouncedHostname],
    queryFn: () => serversApi.networkDomainGuide(uuid, debouncedHostname || undefined),
    enabled: guideOpen && Boolean(uuid),
  })

  useEffect(() => {
    const data = guide.data
    if (data && !data.modes.includes(domainMode)) setDomainMode(data.defaultMode)
  }, [guide.data, domainMode])

  const domainVerify = useMutation({
    mutationFn: () =>
      serversApi.networkDomainVerify(uuid, { hostname: hostname.trim(), mode: domainMode }),
    onSuccess: (data) => {
      if (!data.ok) {
        const code = data.error?.code || "NETWORK_DOMAIN_LOOKUP_FAILED"
        const key = `errors.${code}` as MessageKey
        const translated = t(key, data.error?.params ?? {})
        setDomainError(
          translated === key ? t("server.networkPage.domainVerifyFailed") : String(translated)
        )
        setDomainOverride(null)
        return
      }
      setDomainOverride(data.displayAddress || hostname.trim())
      setDomainError("")
      toast.add({ title: t("server.networkPage.domainVerifyOk"), type: "success" })
    },
    onError: (cause) => {
      setDomainError(errorMessage(cause, t("server.networkPage.domainVerifyFailed")))
      setDomainOverride(null)
    },
  })

  function verifyDomain() {
    if (!hostname.trim()) {
      setDomainError(t("server.networkPage.domainHostnameRequired"))
      return
    }
    setDomainError("")
    domainVerify.mutate()
  }

  function guideHint(key?: string) {
    if (!key) return ""
    const value = t(`server.networkPage.domainHint.${key}` as MessageKey)
    const raw = `server.networkPage.domainHint.${key}`
    return String(value) === raw ? "" : String(value)
  }

  const domainRecords: DomainGuideRecord[] =
    guide.data?.recordsByMode?.[domainMode] ?? []

  const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(totalCount / pageSize)) : 1

  const purposeItems: Record<string, string> = {
    "": t("server.networkPage.allPurposes"),
    ...Object.fromEntries(facets.map((facet) => [facet.purpose, purposeLabel(facet.purpose)])),
  }
  const pageSizeItems: Record<string, string> = Object.fromEntries(
    PAGE_SIZES.map((size) => [String(size), String(size)])
  )

  return (
    <div className="flex flex-col gap-4" data-testid="network-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.network.title")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("server.network.description")}</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        {releasable > 0 && (
          <Badge variant="default" data-testid="network-releasable-count">
            {t("server.networkPage.extraCount", { count: releasable })}
          </Badge>
        )}
        <Input
          className="max-w-64"
          value={search}
          placeholder={t("server.networkPage.searchPlaceholder")}
          onChange={(event) => {
            setSearch(event.target.value)
            setPage(1)
          }}
        />
        <Select
          value={purpose}
          items={purposeItems}
          onValueChange={(value) => {
            setPurpose(value ?? "")
            setPage(1)
          }}
        >
          <SelectTrigger className="w-40" data-testid="network-purpose-filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">{t("server.networkPage.allPurposes")}</SelectItem>
            {facets.map((facet) => (
              <SelectItem key={facet.purpose} value={facet.purpose}>
                {purposeLabel(facet.purpose)} ({facet.count})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("")
              setPurpose("")
              setPage(1)
            }}
          >
            {t("server.networkPage.resetFilters")}
          </Button>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label={t("server.networkPage.refreshAria")}
                  disabled={network.isFetching}
                  onClick={() => void network.refetch()}
                />
              }
            >
              {network.isFetching ? <Spinner /> : <RefreshCwIcon />}
            </TooltipTrigger>
            <TooltipContent>{t("server.networkPage.refresh")}</TooltipContent>
          </Tooltip>
          <Button variant="outline" size="sm" onClick={() => setGuideOpen(true)}>
            <GlobeIcon />
            {t("server.networkPage.domainTitle")}
          </Button>
          <Button size="sm" disabled={assign.isPending} onClick={openAssign}>
            {assign.isPending ? <Spinner /> : <PlusIcon />}
            {t("server.networkPage.addPorts")}
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="flex items-start gap-3">
          <div className="rounded-md bg-primary/10 p-2 text-primary">
            <GlobeIcon className="size-5" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-xs text-muted-foreground">
              {t("server.networkPage.heroGameLabel")}
            </span>
            <code
              className="truncate text-base font-semibold"
              data-testid="network-game-address"
              title={gameAddress}
            >
              {gameAddress}
            </code>
            {!primary && (
              <span className="text-xs text-muted-foreground" data-testid="network-game-no-port">
                {t("server.networkPage.guideNoGamePort")}
              </span>
            )}
            {primary && probeEnabled && reachability && reachability.status !== "unknown" && (
              <div
                className="flex flex-wrap items-center gap-2"
                data-testid="network-reachability"
              >
                <Badge variant={reachability.status === "ok" ? "default" : "destructive"}>
                  {reachability.status === "ok"
                    ? t("server.networkPage.reachabilityOk")
                    : t("server.networkPage.reachabilityFailed")}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {t("server.networkPage.reachabilityDetail", {
                    ms:
                      reachability.latencyMs != null
                        ? Math.round(reachability.latencyMs)
                        : "-",
                    time: formatDate(reachability.checkedAt),
                  })}
                </span>
              </div>
            )}
          </div>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => void copyText(gameAddress)}
                />
              }
            >
              <CopyIcon />
            </TooltipTrigger>
            <TooltipContent>{t("server.networkPage.copyAddress")}</TooltipContent>
          </Tooltip>
        </CardContent>
      </Card>

      {/* Pool usage */}
      {pool && poolLimit > 0 && (
        <Card>
          <CardContent className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">{t("server.networkPage.portsUsed")}</span>
              <strong>
                {poolUsed} / {poolLimit}
              </strong>
            </div>
            <Progress value={poolPercent} />
          </CardContent>
        </Card>
      )}

      {/* List */}
      {network.isLoading && rows.length === 0 ? (
        <LoadingState />
      ) : network.isError && rows.length === 0 ? (
        <ErrorState
          message={errorMessage(network.error, t("server.networkPage.loadFailed"))}
          onRetry={() => void network.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title={
            hasFilters
              ? t("server.networkPage.emptyFiltered")
              : t("server.networkPage.emptyDefault")
          }
          description={
            hasFilters
              ? t("server.networkPage.emptyFilteredHelp")
              : t("server.networkPage.emptyDefaultHelp")
          }
          action={
            hasFilters ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch("")
                  setPurpose("")
                }}
              >
                {t("server.networkPage.resetFilters")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="rounded-lg border" data-testid="network-cards">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("server.networkPage.colPurpose")}</TableHead>
                <TableHead>{t("server.networkPage.colIp")}</TableHead>
                <TableHead className="w-24">{t("server.networkPage.colPort")}</TableHead>
                <TableHead className="w-32">{t("server.networkPage.colProtocol")}</TableHead>
                <TableHead className="w-40">{t("server.networkPage.colAssigned")}</TableHead>
                <TableHead className="w-40" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((allocation) => {
                const isProtected = protectedIds.has(allocation.id)
                return (
                  <TableRow key={allocation.id}>
                    <TableCell>
                      <Badge variant={variantFor(allocation.purpose)}>
                        {purposeLabel(allocation.purpose)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono" data-testid="network-allocation-ip">
                        {allocation.displayHost || allocation.ip}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono" data-testid="network-allocation-port">
                        {allocation.port}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {t("server.networkPage.protocolTcpUdp")}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(allocation.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t("server.networkPage.edit")}
                                disabled={!canEdit(allocation)}
                                onClick={() => openEdit(allocation)}
                              />
                            }
                          >
                            <PencilIcon />
                          </TooltipTrigger>
                          <TooltipContent>
                            {canEdit(allocation)
                              ? t("server.networkPage.edit")
                              : t("server.networkPage.onlyExtraEditable")}
                          </TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t("server.networkPage.useAsGamePort")}
                                disabled={!canPromote(allocation)}
                                onClick={() => openPromote(allocation)}
                              />
                            }
                          >
                            {promote.isPending && promoteTarget?.id === allocation.id ? (
                              <Spinner />
                            ) : (
                              <ArrowRightIcon />
                            )}
                          </TooltipTrigger>
                          <TooltipContent>
                            {canPromote(allocation)
                              ? t("server.networkPage.useAsGamePort")
                              : t("server.networkPage.onlyExtraPromotable")}
                          </TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t("server.networkPage.release")}
                                disabled={isProtected || !canManage}
                                onClick={() => openRelease(allocation)}
                              />
                            }
                          >
                            {isProtected ? <LockIcon /> : <Trash2Icon />}
                          </TooltipTrigger>
                          <TooltipContent>
                            {isProtected
                              ? t("server.networkPage.primaryCannotRelease")
                              : t("server.networkPage.release")}
                          </TooltipContent>
                        </Tooltip>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pagination */}
      {totalCount > pageSize && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            <ChevronUpIcon className="rotate-180" />
            {t("common.previous", { defaultValue: "Previous" })}
          </Button>
          <span className="text-sm text-muted-foreground">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
          >
            {t("common.next", { defaultValue: "Next" })}
            <ChevronDownIcon />
          </Button>
          <Select
            value={String(pageSize)}
            items={pageSizeItems}
            onValueChange={(value) => {
              setPageSize(Number(value) || 25)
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
        </div>
      )}

      {/* Domain guide */}
      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("server.networkPage.domainTitle")}</DialogTitle>
            <DialogDescription>{t("server.networkPage.domainIntro")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  className="max-w-72"
                  value={hostname}
                  placeholder={t("server.networkPage.domainHostnamePlaceholder")}
                  onChange={(event) => setHostname(event.target.value)}
                />
                <Button
                  variant="outline"
                  size="sm"
                  disabled={guide.isFetching}
                  onClick={() => void guide.refetch()}
                >
                  {guide.isFetching ? <Spinner /> : <RefreshCwIcon />}
                  {t("server.networkPage.domainRefreshGuide")}
                </Button>
                <Button
                  size="sm"
                  disabled={domainVerify.isPending}
                  onClick={verifyDomain}
                >
                  {domainVerify.isPending ? <Spinner /> : <CheckIcon />}
                  {t("server.networkPage.domainVerify")}
                </Button>
                {domainOverride && (
                  <Button variant="ghost" size="sm" onClick={() => setDomainOverride(null)}>
                    {t("server.networkPage.domainRestoreIp")}
                  </Button>
                )}
              </div>
              {domainError && (
                <Alert variant="destructive">
                  <AlertDescription>{domainError}</AlertDescription>
                </Alert>
              )}
              {domainOverride && (
                <Alert>
                  <CircleCheckIcon />
                  <AlertDescription>
                    {t("server.networkPage.domainVerifiedAs", { address: domainOverride })}
                  </AlertDescription>
                </Alert>
              )}
              {guide.data && guide.data.modes.length > 1 && (
                <div className="flex flex-wrap gap-2" data-testid="network-domain-modes">
                  {guide.data.modes.map((mode) => (
                    <Button
                      key={mode}
                      variant={domainMode === mode ? "default" : "outline"}
                      size="sm"
                      onClick={() => setDomainMode(mode)}
                    >
                      {t(
                        (mode === "srv"
                          ? "server.networkPage.domainModeSrv"
                          : mode === "cname"
                            ? "server.networkPage.domainModeCname"
                            : "server.networkPage.domainModeA") as MessageKey
                      )}
                    </Button>
                  ))}
                </div>
              )}
              {domainRecords.length > 0 && (
                <div className="flex flex-col gap-2" data-testid="network-domain-records">
                  {domainRecords.map((record, index) => (
                    <div key={`${record.type}-${record.name}-${index}`} className="rounded-md border p-3">
                      <Badge variant="secondary">{record.type}</Badge>
                      <div className="mt-2 flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                          <span className="w-20 shrink-0 text-xs text-muted-foreground">
                            {t("server.networkPage.domainColName")}
                          </span>
                          <code className="min-w-0 flex-1 truncate">{record.name}</code>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("server.networkPage.domainCopy")}
                            onClick={() => void copyText(record.name)}
                          >
                            <CopyIcon />
                          </Button>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-20 shrink-0 text-xs text-muted-foreground">
                            {t("server.networkPage.domainColValue")}
                          </span>
                          <code className="min-w-0 flex-1 truncate">{record.value}</code>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("server.networkPage.domainCopy")}
                            onClick={() => void copyText(record.value)}
                          >
                            <CopyIcon />
                          </Button>
                        </div>
                        {guideHint(record.hintKey) && (
                          <p className="text-xs text-muted-foreground">{guideHint(record.hintKey)}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Assign dialog */}
      <Dialog open={assignOpen} onOpenChange={(open) => !open && setAssignOpen(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.networkPage.assignTitle")}</DialogTitle>
            <DialogDescription>{t("server.networkPage.assignEffect")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs text-muted-foreground">
                {t("server.networkPage.labelPurpose")}
              </span>
              <Input
                value={assignPurpose}
                onChange={(event) => setAssignPurpose(event.target.value)}
              />
              {purposeErrors.length > 0 && (
                <span className="flex items-center gap-1 text-xs text-destructive">
                  <TriangleAlertIcon className="size-3" />
                  {purposeErrors[0]}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant={assignMode === "auto" ? "default" : "outline"}
                onClick={() => setAssignMode("auto")}
              >
                {t("server.networkPage.modeAutoTitle")}
              </Button>
              <Button
                variant={assignMode === "custom" ? "default" : "outline"}
                onClick={() => setAssignMode("custom")}
              >
                {t("server.networkPage.modeCustomTitle")}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {assignMode === "auto"
                ? t("server.networkPage.modeAutoDesc")
                : t("server.networkPage.modeCustomDesc")}
            </p>
            {assignMode === "custom" && (
              <div className="flex flex-col gap-3 rounded-md border p-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs text-muted-foreground">
                      {t("server.networkPage.startPort")}
                    </span>
                    <Input
                      type="number"
                      value={startPort ?? ""}
                      onChange={(event) =>
                        setStartPort(
                          event.target.value === "" ? null : Number(event.target.value)
                        )
                      }
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs text-muted-foreground">
                      {t("server.networkPage.howMany")}
                    </span>
                    <Input
                      type="number"
                      min={1}
                      value={count}
                      onChange={(event) =>
                        setCount(Math.max(1, Math.round(Number(event.target.value) || 1)))
                      }
                    />
                  </div>
                </div>
                {availability.isFetching && (
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Spinner />
                    {t("server.networkPage.checking")}
                  </span>
                )}
                {availability.data && !availability.isFetching && (
                  <div
                    className={`flex flex-col gap-0.5 text-xs ${availability.data.available ? "text-emerald-600" : "text-destructive"}`}
                    data-testid="network-assign-usage"
                  >
                    <span>
                      {availability.data.available
                        ? t("server.networkPage.available")
                        : availability.data.inRange
                          ? availability.data.remaining != null &&
                              availability.data.remaining < count
                            ? t("server.networkPage.portLimitReached")
                            : t("server.networkPage.portInUse")
                          : t("server.networkPage.allowedRange")}
                    </span>
                    {availability.data.available && availability.data.ports.length > 0 && (
                      <span className="font-mono">
                        {availability.data.ports.length > 1
                          ? `${availability.data.ports[0]}-${availability.data.ports[availability.data.ports.length - 1]}`
                          : availability.data.ports[0]}
                      </span>
                    )}
                    {availability.data.suggestion != null && !availability.data.available && (
                      <Button
                        variant="link"
                        size="sm"
                        className="h-auto p-0"
                        onClick={() => setStartPort(availability.data?.suggestion ?? null)}
                      >
                        {t("server.networkPage.tryPort")} {availability.data.suggestion}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>
              {t("server.networkPage.cancel")}
            </Button>
            <Button
              disabled={assign.isPending || purposeErrors.length > 0}
              onClick={() => assign.mutate()}
            >
              {assign.isPending && <Spinner />}
              {t("server.networkPage.addPort")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={editOpen} onOpenChange={(open) => !open && setEditOpen(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.networkPage.editTitle")}</DialogTitle>
            <DialogDescription>{t("server.networkPage.onlyExtraEditable")}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2">
            <Fact
              label={t("server.networkPage.editAddress")}
              value={addressOf(editTarget)}
              wide
              testid="network-edit-address"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-muted-foreground">
              {t("server.networkPage.labelPurpose")}
            </span>
            <Input value={editPurpose} onChange={(event) => setEditPurpose(event.target.value)} />
            {editErrors.length > 0 && (
              <span className="flex items-center gap-1 text-xs text-destructive">
                <TriangleAlertIcon className="size-3" />
                {editErrors[0]}
              </span>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              {t("server.networkPage.cancel")}
            </Button>
            <Button
              disabled={edit.isPending || editErrors.length > 0}
              onClick={() => edit.mutate()}
            >
              {edit.isPending && <Spinner />}
              {t("server.networkPage.editSave")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Promote confirmation */}
      <Dialog open={promoteOpen} onOpenChange={(open) => !open && setPromoteOpen(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.networkConfirm.promoteTitle")}</DialogTitle>
            <DialogDescription>{t("server.networkConfirm.promoteNote")}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2">
            <Fact
              label={t("server.networkConfirm.labelCurrentAddress")}
              value={gameAddress}
              wide
              testid="network-promote-current"
            />
            <Fact
              label={t("server.networkConfirm.labelNewAddress")}
              value={addressOf(promoteTarget)}
              wide
              testid="network-promote-next"
            />
            <Fact
              label={t("server.networkConfirm.labelPurpose")}
              value={purposeLabel(promoteTarget?.purpose)}
              testid="network-promote-purpose"
            />
            <Fact
              label={t("server.networkConfirm.labelServer")}
              value={promoteTarget?.serverName || server.data?.name || "-"}
              testid="network-promote-server"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPromoteOpen(false)}>
              {t("server.networkConfirm.cancel")}
            </Button>
            <Button disabled={promote.isPending} onClick={() => promote.mutate()}>
              {promote.isPending && <Spinner />}
              {t("server.networkConfirm.promoteConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Release confirmation */}
      <Dialog open={releaseOpen} onOpenChange={(open) => !open && setReleaseOpen(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.networkConfirm.releaseTitle")}</DialogTitle>
            <DialogDescription>{t("server.networkConfirm.releaseNote")}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2">
            <Fact
              label={t("server.networkConfirm.labelAddress")}
              value={addressOf(releaseTarget)}
              wide
              testid="network-release-address"
            />
            <Fact
              label={t("server.networkConfirm.labelPurpose")}
              value={purposeLabel(releaseTarget?.purpose)}
              testid="network-release-purpose"
            />
            <Fact
              label={t("server.networkConfirm.labelServer")}
              value={releaseTarget?.serverName || server.data?.name || "-"}
              testid="network-release-server"
            />
            <Fact
              label={t("server.networkConfirm.labelCreated")}
              value={formatDate(releaseTarget?.createdAt)}
              testid="network-release-created"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReleaseOpen(false)}>
              {t("server.networkConfirm.keepPort")}
            </Button>
            <Button variant="destructive" disabled={release.isPending} onClick={() => release.mutate()}>
              {release.isPending && <Spinner />}
              {t("server.networkConfirm.releaseConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
