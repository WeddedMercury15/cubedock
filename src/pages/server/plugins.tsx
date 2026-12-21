import { useEffect, useState, type ReactNode } from "react"
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import type { TFunction } from "i18next"
import {
  AlertTriangleIcon,
  ArrowUpCircleIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  HelpCircleIcon,
  PackageIcon,
  PuzzleIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SearchIcon,
  ServerIcon,
  TagIcon,
  Trash2Icon,
  XCircleIcon,
} from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { PluginSourceIcon } from "@/components/plugin-source-icon"
import { Alert, AlertDescription } from "@/components/ui/alert"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n, type MessageKey } from "@/i18n"
import { useServer } from "@/hooks/use-server"
import { assetUrl } from "@/lib/api/client"
import { pluginsApi } from "@/lib/api/plugins"
import type {
  PluginActor,
  PluginCatalogItem,
  PluginInstall,
  PluginManifestItem,
} from "@/lib/api/types"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

type CompatibilityFilter = "all" | "compatible" | "incompatible" | "unknown"

const COMPATIBILITY_LABEL = {
  compatible: "server.plugins.compatibilityCompatible",
  incompatible: "server.plugins.compatibilityIncompatible",
  unknown: "server.plugins.compatibilityUnknown",
} as const

const INSTALL_STATUS_LABEL: Record<string, MessageKey> = {
  queued: "server.plugins.installStatus.queued",
  installing: "server.plugins.installStatus.installing",
  installed: "server.plugins.installStatus.installed",
  failed: "server.plugins.installStatus.failed",
  removing: "server.plugins.installStatus.removing",
  removed: "server.plugins.installStatus.removed",
}

function installStatusVariant(
  status?: string
): "secondary" | "outline" | "destructive" {
  if (status === "failed" || status === "removed") {
    return "destructive"
  }
  if (status === "installed") {
    return "secondary"
  }
  return "outline"
}

const MARKET_PAGE_SIZES = [12, 24, 48]
const INSTALLED_PAGE_SIZES = [10, 20, 50]

function containsChinese(value: string) {
  return /[\u4e00-\u9fff]/.test(value)
}

function readExpertMode() {
  try {
    const stored = localStorage.getItem("ui")
    return Boolean(stored ? JSON.parse(stored)?.expertMode : false)
  } catch {
    return false
  }
}

function pluginKey(item: PluginCatalogItem) {
  return `${item.source}:${item.slug}`
}

function installKey(item: { id?: string; source?: string; slug?: string }) {
  return item.source && item.slug
    ? `${item.source}:${item.slug}`
    : (item.id ?? "")
}

function pluginActorLabel(actor: PluginActor | undefined, t: TFunction<"translation">) {
  if (actor?.kind === "system") {
    return t("server.plugins.actorSystem")
  }
  const name = actor?.name?.trim()
  if (name && actor?.kind === "owner") {
    return t("server.plugins.actorOwner", { name })
  }
  if (name && (actor?.kind === "collaborator" || actor?.kind === "user")) {
    return name
  }
  return t("server.plugins.actorUnknown")
}

function manifestToInstall(item: PluginManifestItem): PluginInstall {
  return {
    id: item.id ?? installKey(item),
    pluginName: item.name || item.slug,
    slug: item.slug,
    source: item.source,
    version: item.version,
    requestedVersion: item.version,
    installedVersion: item.version,
    status: "installed",
    iconUrl: item.iconUrl,
    itemType: item.itemType,
    gameTypeSlug: item.gameTypeSlug,
    projectUrl: item.projectUrl,
    pluginProjectUrl: item.projectUrl,
    createdAt: item.installedAt,
    updatedAt: item.updatedAt,
    completedAt: item.installedAt ?? null,
  }
}

const SOURCE_LABELS: Record<string, string> = {
  curseforge: "CurseForge",
  hangar: "Hangar",
  modrinth: "Modrinth",
  spig: "SpigotMC",
  spiget: "SpigotMC",
  spigot: "SpigotMC",
  thunderstore: "Thunderstore",
  poggit: "Poggit",
  lip: "LeviLamina (lip)",
  umod: "uMod",
  ficsit: "ficsit.app",
  modio: "mod.io",
  factorio: "Factorio Mod Portal",
  workshop: "Steam Workshop",
  github: "GitHub",
  manual: "Manual",
}

function sourceLabel(source: string) {
  return SOURCE_LABELS[source.toLowerCase()] ?? source
}

function formatDownloads(value?: number) {
  if (!value) {
    return ""
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1)}K`
  }
  return String(value)
}

function PaginationBar({
  page,
  pageSize,
  total,
  pageSizes,
  loading,
  onPageChange,
  onPageSizeChange,
}: {
  page: number
  pageSize: number
  total: number
  pageSizes: number[]
  loading?: boolean
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
}) {
  const { t } = useI18n()
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const current = Math.min(page, pages)
  const from = total === 0 ? 0 : (current - 1) * pageSize + 1
  const to = Math.min(total, current * pageSize)

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-muted-foreground">
        {t("server.plugins.range", { from, to, count: total })}
      </p>
      <div className="flex items-center gap-2">
        <Select
          value={String(pageSize)}
          items={pageSizes.map((size) => ({
            value: String(size),
            label: t("server.plugins.perPage", { size }),
          }))}
          onValueChange={(value) => onPageSizeChange(Number(value ?? pageSize))}
        >
          <SelectTrigger size="sm" className="w-30">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {pageSizes.map((size) => (
              <SelectItem key={size} value={String(size)}>
                {t("server.plugins.perPage", { size })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-xs whitespace-nowrap text-muted-foreground">
          {t("server.plugins.pageOf", { page: current, pages })}
        </span>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={t("server.plugins.previous")}
          disabled={loading || current <= 1}
          onClick={() => onPageChange(current - 1)}
        >
          <ChevronLeftIcon />
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={t("server.plugins.next")}
          disabled={loading || current >= pages}
          onClick={() => onPageChange(current + 1)}
        >
          <ChevronRightIcon />
        </Button>
      </div>
    </div>
  )
}

function InstallFact({
  icon,
  primary,
  secondary,
  tone = "default",
}: {
  icon: ReactNode
  primary: ReactNode
  secondary?: ReactNode
  tone?: "default" | "success" | "warning" | "error"
}) {
  return (
    <div className="flex items-start gap-3 p-3">
      <span
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted",
          tone === "success" && "text-emerald-600 dark:text-emerald-400",
          tone === "warning" && "text-amber-600 dark:text-amber-400",
          tone === "error" && "text-destructive",
          tone === "default" && "text-muted-foreground"
        )}
      >
        {icon}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-medium">{primary}</span>
        {secondary && (
          <span className="text-xs text-muted-foreground">{secondary}</span>
        )}
      </div>
    </div>
  )
}

export function ServerPluginsPage() {
  const { t, language } = useI18n()
  const isZh = language === "zh-CN"
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const [expertMode, setExpertMode] = useState(readExpertMode)
  useEffect(() => {
    const onExpertMode = (event: Event) =>
      setExpertMode(Boolean((event as CustomEvent).detail))
    window.addEventListener("cubedock:expert-mode", onExpertMode)
    return () => window.removeEventListener("cubedock:expert-mode", onExpertMode)
  }, [])
  const [tab, setTab] = useState<"market" | "installed">("installed")
  const [input, setInput] = useState("")
  const [query, setQuery] = useState("")
  const [compatibility, setCompatibility] =
    useState<CompatibilityFilter>("compatible")
  const [source, setSource] = useState("all")
  const [itemType, setItemType] = useState("all")
  const [versionInput, setVersionInput] = useState("")
  const [versionFilter, setVersionFilter] = useState("")
  const [marketPage, setMarketPage] = useState(1)
  const [marketPageSize, setMarketPageSize] = useState(24)
  const [installedPage, setInstalledPage] = useState(1)
  const [installedPageSize, setInstalledPageSize] = useState(20)
  const [installedActorQuery, setInstalledActorQuery] = useState("")
  const [removing, setRemoving] = useState<PluginInstall | null>(null)
  const [installing, setInstalling] = useState<PluginCatalogItem | null>(null)
  const [installOpen, setInstallOpen] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [nameTranslations, setNameTranslations] = useState<
    Record<string, string>
  >({})
  const [descriptionTranslations, setDescriptionTranslations] = useState<
    Record<string, string>
  >({})

  const installed = useQuery({
    queryKey: ["server", uuid, "plugins", "installs"],
    queryFn: () => pluginsApi.installed(uuid, { limit: 50 }),
    enabled: Boolean(uuid),
  })

  const manifest = useQuery({
    queryKey: ["server", uuid, "plugin-manifest"],
    queryFn: () => pluginsApi.manifest(uuid),
    enabled: Boolean(uuid),
    retry: false,
  })

  const updates = useQuery({
    queryKey: ["server", uuid, "plugin-updates"],
    queryFn: () => pluginsApi.updates(uuid),
    enabled: Boolean(uuid),
  })

  const catalog = useQuery({
    queryKey: [
      "server",
      uuid,
      "plugin-catalog",
      query,
      compatibility,
      source,
      itemType,
      versionFilter,
      marketPage,
      marketPageSize,
    ],
    queryFn: () =>
      pluginsApi.catalog(uuid, {
        q: query || undefined,
        compatibility: compatibility === "all" ? undefined : compatibility,
        source: source === "all" ? undefined : source,
        type: itemType === "all" ? undefined : itemType,
        gameVersion: versionFilter || undefined,
        limit: marketPageSize,
        offset: (marketPage - 1) * marketPageSize,
      }),
    enabled: Boolean(uuid),
    placeholderData: keepPreviousData,
  })

  const server = useServer(uuid)

  const resolve = useQuery({
    queryKey: [
      "server",
      uuid,
      "plugin-resolve",
      installing?.source,
      installing?.slug,
      installing?.version,
      installing?.itemType,
      versionFilter,
      catalog.data?.serverContext?.gameVersion,
      catalog.data?.serverContext?.serverType,
    ],
    queryFn: () => {
      if (!installing) {
        throw new Error("Missing plugin")
      }
      return pluginsApi.resolve(uuid, installing.slug, {
        gameVersion:
          versionFilter ||
          catalog.data?.serverContext?.gameVersion ||
          catalog.data?.serverContext?.mcVersion,
        serverType: catalog.data?.serverContext?.serverType,
        type: installing.itemType,
        version: installing.version,
      })
    },
    enabled: Boolean(installOpen && uuid && installing?.slug),
    retry: false,
  })

  const installRows = installed.data?.results ?? []
  const actors = installed.data?.actors
  const manifestRows = manifest.data?.plugins ?? []
  const seenInstalls = new Set<string>()
  for (const row of installRows) {
    if (row.id) {
      seenInstalls.add(row.id)
    }
    const key = installKey(row)
    if (key) {
      seenInstalls.add(key)
    }
  }
  const rows = [
    ...installRows,
    ...manifestRows
      .filter((entry) => {
        if (entry.id && seenInstalls.has(entry.id)) {
          return false
        }
        const key = installKey(entry)
        return !key || !seenInstalls.has(key)
      })
      .map(manifestToInstall),
  ].filter((row) => {
    const actorQuery = installedActorQuery.trim().toLowerCase()
    return (
      !actorQuery ||
      pluginActorLabel(row.operationActor ?? actors?.[row.id], t)
        .toLowerCase()
        .includes(actorQuery)
    )
  })
  const items = catalog.data?.results ?? []
  const installedTotal = rows.length
  const installedRows = rows.slice(
    (installedPage - 1) * installedPageSize,
    installedPage * installedPageSize
  )
  const installedLoading =
    installed.isLoading || (manifest.isLoading && installRows.length === 0)
  const marketTotal = catalog.data?.count ?? items.length
  const installedPages = Math.max(
    1,
    Math.ceil(installedTotal / installedPageSize)
  )
  const marketPages = Math.max(1, Math.ceil(marketTotal / marketPageSize))

  useEffect(() => {
    if (installedPage > installedPages) {
      setInstalledPage(installedPages)
    }
  }, [installedPage, installedPages])

  useEffect(() => {
    if (marketPage > marketPages) {
      setMarketPage(marketPages)
    }
  }, [marketPage, marketPages])

  useEffect(() => {
    if (!isZh) {
      return
    }
    const pending = items.flatMap((item) => {
      const name = (item.name ?? "").trim()
      if (
        !name ||
        (item.nameZh ?? "").trim() ||
        containsChinese(name) ||
        nameTranslations[pluginKey(item)]
      ) {
        return []
      }
      return [{ id: pluginKey(item), text: name }]
    })
    if (pending.length === 0) {
      return
    }
    let cancelled = false
    void pluginsApi
      .translate(pending, "name")
      .then((response) => {
        if (cancelled || !response.enabled) {
          return
        }
        setNameTranslations((current) => {
          const next = { ...current }
          let changed = false
          for (const entry of response.items) {
            const text = (entry.text ?? "").trim()
            if (text && next[entry.id] !== text) {
              next[entry.id] = text
              changed = true
            }
          }
          return changed ? next : current
        })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [items, isZh, nameTranslations])

  useEffect(() => {
    if (!isZh) {
      return
    }
    const pending = items.flatMap((item) => {
      const description = (item.description ?? "").trim()
      if (
        !description ||
        (item.descriptionZh ?? "").trim() ||
        containsChinese(description) ||
        descriptionTranslations[pluginKey(item)]
      ) {
        return []
      }
      return [{ id: pluginKey(item), text: description }]
    })
    if (pending.length === 0) {
      return
    }
    let cancelled = false
    void pluginsApi
      .translate(pending, "description")
      .then((response) => {
        if (cancelled || !response.enabled) {
          return
        }
        setDescriptionTranslations((current) => {
          const next = { ...current }
          let changed = false
          for (const entry of response.items) {
            const text = (entry.text ?? "").trim()
            if (text && next[entry.id] !== text) {
              next[entry.id] = text
              changed = true
            }
          }
          return changed ? next : current
        })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [items, isZh, descriptionTranslations])

  const zhName = (item: PluginCatalogItem) =>
    (item.nameZh || nameTranslations[pluginKey(item)] || "").trim()
  const displayName = (item: PluginCatalogItem) =>
    (isZh ? zhName(item) : "") || item.name || item.slug
  const displaySubName = (item: PluginCatalogItem) => {
    const zh = isZh ? zhName(item) : ""
    return zh && item.name && item.name !== zh ? item.name : ""
  }
  const displayDescription = (item: PluginCatalogItem) => {
    if (isZh) {
      const zh = (
        item.descriptionZh ||
        descriptionTranslations[pluginKey(item)] ||
        ""
      ).trim()
      if (zh) {
        return zh
      }
    }
    return item.description ?? ""
  }

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: ["server", uuid, "plugins"],
    })
    void queryClient.invalidateQueries({
      queryKey: ["server", uuid, "plugin-manifest"],
    })
    void queryClient.invalidateQueries({
      queryKey: ["server", uuid, "plugin-updates"],
    })
  }

  const onError = (cause: unknown) =>
    setError(cause instanceof Error ? cause.message : t("error.generic"))

  const install = useMutation({
    mutationFn: (item: PluginCatalogItem) =>
      pluginsApi.install(uuid, item, {
        force: item.compatibility === "incompatible",
      }),
    onSuccess: () => {
      setInstallOpen(false)
      setError(null)
      invalidate()
    },
    onError,
  })

  const remove = useMutation({
    mutationFn: (id: string) => pluginsApi.remove(uuid, id),
    onSuccess: () => {
      setRemoveOpen(false)
      setError(null)
      invalidate()
    },
    onError,
  })

  const update = useMutation({
    mutationFn: (item: PluginInstall) =>
      pluginsApi.update(
        uuid,
        item.id,
        updates.data?.updates?.find(
          (entry) => entry.pluginInstallId === item.id
        )?.latestVersion
      ),
    onSuccess: () => {
      setError(null)
      invalidate()
    },
    onError,
  })

  const latest = new Map(
    (updates.data?.updates ?? []).map((entry) => [
      entry.pluginInstallId,
      entry.latestVersion,
    ])
  )

  const totals = catalog.data?.totals
  const withCount = (label: string, count?: number) =>
    count && count > 0 ? `${label} (${count})` : label
  const compatibilityItems = [
    { value: "all", label: t("server.plugins.compatibilityAll") },
    {
      value: "compatible",
      label: withCount(
        t("server.plugins.compatibilityCompatible"),
        totals?.compatible
      ),
    },
    {
      value: "incompatible",
      label: withCount(
        t("server.plugins.compatibilityIncompatible"),
        totals?.incompatible
      ),
    },
    {
      value: "unknown",
      label: withCount(
        t("server.plugins.compatibilityUnknown"),
        totals?.unknown
      ),
    },
  ]

  const serverContext = catalog.data?.serverContext
  const showItemType =
    !serverContext?.gameType || serverContext.gameType === "minecraft"
  const catalogSources = serverContext?.availableSources?.length
    ? serverContext.availableSources
    : ["curseforge", "hangar", "modrinth", "spig"]
  const sourceValues = Array.from(
    new Set([
      ...catalogSources.map((value) => (value === "spiget" ? "spig" : value)),
      "manual",
    ])
  )
  const sourceItems = [
    { value: "all", label: t("server.plugins.sourceAll") },
    ...sourceValues.map((value) => ({ value, label: sourceLabel(value) })),
  ]
  const resolvePreview = resolve.data?.resolvePreview
  const resolveDependencies = resolvePreview?.dependencies ?? []
  const pendingDependencies = resolveDependencies.filter(
    (entry) => entry.status === "pending" || entry.status === "queued"
  )
  const installedDependencies = resolveDependencies.filter(
    (entry) => entry.status === "already_installed"
  )
  const unresolvedDependencies = resolveDependencies.filter(
    (entry) => entry.status === "unresolved"
  )
  const dialogGameVersion =
    versionFilter ||
    serverContext?.gameVersion ||
    serverContext?.mcVersion ||
    ""
  const dialogVersion = installing
    ? resolvePreview?.version ||
      installing.version ||
      (installing.supportedVersions && installing.supportedVersions.length > 1
        ? t("server.plugins.supportedCount", {
            count: installing.supportedVersions.length,
          })
        : t("server.plugins.versionLatest"))
    : ""
  const compatibilityKey = installing?.compatibility
    ? COMPATIBILITY_LABEL[
        installing.compatibility as keyof typeof COMPATIBILITY_LABEL
      ]
    : undefined
  const dialogCompatibility = compatibilityKey ? t(compatibilityKey) : ""
  const dialogReasonKey = installing?.compatibilityCode
    ? (`server.plugins.reason.${installing.compatibilityCode}` as MessageKey)
    : null
  const dialogReason = dialogReasonKey
    ? t(dialogReasonKey, installing?.compatibilityParams ?? {})
    : ""
  const dialogReasonText =
    dialogReason && dialogReason !== dialogReasonKey
      ? dialogReason
      : (installing?.compatibilityReason ?? "")
  const dialogTitle = (() => {
    if (!installing) {
      return ""
    }
    const original = installing.name ?? installing.slug
    const zh = isZh ? zhName(installing) : ""
    return zh && original && original !== zh
      ? `${original} · ${zh}`
      : zh || original
  })()
  const itemTypeItems = [
    { value: "all", label: t("server.plugins.typeAll") },
    { value: "plugin", label: t("server.plugins.typePlugin") },
    { value: "mod", label: t("server.plugins.typeMod") },
    { value: "modpack", label: t("server.plugins.typeModpack") },
  ]
  const hasFilters =
    query !== "" ||
    source !== "all" ||
    itemType !== "all" ||
    versionFilter !== "" ||
    compatibility !== "compatible"
  const applyVersionFilter = () => {
    setVersionFilter(versionInput.trim())
    setMarketPage(1)
  }
  const resetFilters = () => {
    setInput("")
    setQuery("")
    setSource("all")
    setItemType("all")
    setVersionInput("")
    setVersionFilter("")
    setCompatibility("compatible")
    setMarketPage(1)
  }

  const refreshing =
    tab === "market"
      ? catalog.isFetching
      : installed.isFetching || manifest.isFetching || updates.isFetching

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.plugins.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.plugins.description")}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={refreshing}
          onClick={() => {
            if (tab === "market") {
              void catalog.refetch()
            } else {
              void installed.refetch()
              void manifest.refetch()
              void updates.refetch()
            }
          }}
        >
          {refreshing ? <Spinner /> : <RefreshCwIcon />}
          {t("common.refresh")}
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Tabs
        value={tab}
        onValueChange={(value) =>
          setTab(value === "installed" ? "installed" : "market")
        }
      >
        <TabsList variant="line">
          <TabsTrigger value="market">
            <PuzzleIcon />
            {t("server.plugins.catalog")}
            {marketTotal > 0 && (
              <span className="rounded-full bg-muted px-1.5 text-[11px] text-muted-foreground tabular-nums">
                {marketTotal}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="installed">
            <PackageIcon />
            {t("server.plugins.installed")}
            {installedTotal > 0 && (
              <span className="rounded-full bg-muted px-1.5 text-[11px] text-muted-foreground tabular-nums">
                {installedTotal}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="market">
          <Card>
            <CardHeader>
              <CardTitle>{t("server.plugins.catalog")}</CardTitle>
              <CardDescription>
                {t("server.plugins.catalogHint")}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-3">
                <form
                  className="flex items-center gap-2 sm:max-w-md"
                  onSubmit={(event) => {
                    event.preventDefault()
                    setQuery(input.trim())
                    setVersionFilter(versionInput.trim())
                    setMarketPage(1)
                  }}
                >
                  <Input
                    value={input}
                    placeholder={t("server.plugins.searchPlaceholder")}
                    onChange={(event) => setInput(event.target.value)}
                  />
                  <Button type="submit" size="sm">
                    <SearchIcon />
                    {t("common.search")}
                  </Button>
                </form>
                <div className="flex flex-wrap items-center gap-2">
                  {showItemType && (
                    <Select
                      value={itemType}
                      items={itemTypeItems}
                      onValueChange={(value) => {
                        setItemType(value ?? "all")
                        setMarketPage(1)
                      }}
                    >
                      <SelectTrigger
                        size="sm"
                        className="w-36"
                        aria-label={t("server.plugins.typeLabel")}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {itemTypeItems.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <Select
                    value={source}
                    items={sourceItems}
                    onValueChange={(value) => {
                      setSource(value ?? "all")
                      setMarketPage(1)
                    }}
                  >
                    <SelectTrigger
                      size="sm"
                      className="w-40"
                      aria-label={t("server.plugins.source")}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {sourceItems.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.value !== "all" && (
                            <PluginSourceIcon source={option.value} />
                          )}
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={compatibility}
                    items={compatibilityItems}
                    onValueChange={(value) => {
                      setCompatibility((value ?? "all") as CompatibilityFilter)
                      setMarketPage(1)
                    }}
                  >
                    <SelectTrigger
                      size="sm"
                      className="w-40"
                      aria-label={t("server.plugins.compatibility")}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {compatibilityItems.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    value={versionInput}
                    placeholder={t("server.plugins.gameVersionPlaceholder")}
                    aria-label={t("server.plugins.gameVersion")}
                    maxLength={32}
                    className="h-8 w-40"
                    onChange={(event) => setVersionInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault()
                        applyVersionFilter()
                      }
                    }}
                  />
                  {hasFilters && (
                    <Button variant="ghost" size="sm" onClick={resetFilters}>
                      <RotateCcwIcon />
                      {t("server.plugins.resetFilters")}
                    </Button>
                  )}
                </div>
              </div>

              {serverContext && expertMode && (
                <div
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border bg-muted/40 px-3 py-2 text-xs"
                  data-testid="plugin-server-context"
                >
                  <span className="shrink-0 font-medium text-muted-foreground">
                    {t("server.plugins.serverCatalog")}
                  </span>
                  <span className="min-w-0 font-semibold break-all">
                    {serverContext.gameType || "-"}
                  </span>
                  <span className="flex items-baseline gap-1.5">
                    <span className="text-muted-foreground">
                      {t("server.plugins.versionLabel")}
                    </span>
                    <strong className="min-w-0 break-all font-semibold">
                      {serverContext.gameVersion ||
                        t("server.plugins.unknown")}
                    </strong>
                  </span>
                  <span className="flex items-baseline gap-1.5">
                    <span className="text-muted-foreground">
                      {t("server.plugins.typeLabel")}
                    </span>
                    <strong className="min-w-0 break-all font-semibold">
                      {serverContext.serverType ||
                        t("server.plugins.unknown")}
                    </strong>
                  </span>
                </div>
              )}

              {catalog.isLoading ? (
                <LoadingState />
              ) : catalog.isError ? (
                <ErrorState
                  message={
                    catalog.error instanceof Error
                      ? catalog.error.message
                      : undefined
                  }
                  onRetry={() => void catalog.refetch()}
                />
              ) : items.length === 0 ? (
                <EmptyState title={t("server.plugins.emptyCatalog")} />
              ) : (
                <div
                  className={cn(
                    "flex flex-col gap-4",
                    catalog.isPlaceholderData && "opacity-60"
                  )}
                  aria-busy={catalog.isFetching}
                >
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {items.map((item) => {
                      const compatibilityLabel = item.compatibility
                        ? COMPATIBILITY_LABEL[
                            item.compatibility as keyof typeof COMPATIBILITY_LABEL
                          ]
                        : undefined
                      const downloads = formatDownloads(item.downloads)
                      return (
                        <div
                          key={`${item.source}:${item.id}`}
                          className="flex h-full flex-col gap-3 rounded-xl border p-4"
                        >
                          <div className="flex items-start gap-3">
                            <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
                              {item.iconUrl ? (
                                <img
                                  src={assetUrl(item.iconUrl)}
                                  alt=""
                                  className="size-full object-cover"
                                />
                              ) : (
                                <PuzzleIcon className="size-5" />
                              )}
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                              <span className="truncate text-sm font-medium">
                                {displayName(item)}
                              </span>
                              {displaySubName(item) && (
                                <span className="truncate text-xs text-muted-foreground">
                                  {displaySubName(item)}
                                </span>
                              )}
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium">
                              <PluginSourceIcon source={item.source} />
                              {sourceLabel(item.source)}
                            </span>
                          </div>
                          <p className="line-clamp-2 min-h-8 text-xs leading-4 text-muted-foreground">
                            {displayDescription(item)}
                          </p>
                          <div className="mt-auto flex flex-wrap items-center gap-2 border-t pt-3">
                            {compatibilityLabel && (
                              <Badge
                                variant={
                                  item.compatibility === "incompatible"
                                    ? "destructive"
                                    : item.compatibility === "compatible"
                                      ? "secondary"
                                      : "outline"
                                }
                              >
                                {t(compatibilityLabel)}
                              </Badge>
                            )}
                            {downloads && (
                              <span
                                className="flex items-center gap-1 text-xs text-muted-foreground"
                                title={t("server.plugins.downloadsCount", {
                                  count: downloads,
                                })}
                              >
                                <DownloadIcon className="size-3.5" />
                                {downloads}
                              </span>
                            )}
                            {item.version && (
                              <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">
                                {item.version}
                              </span>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              className="ml-auto shrink-0"
                              onClick={() => {
                                setInstalling(item)
                                setInstallOpen(true)
                              }}
                            >
                              <DownloadIcon />
                              {t("server.plugins.install")}
                            </Button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  {marketTotal > 0 && (
                    <PaginationBar
                      page={marketPage}
                      pageSize={marketPageSize}
                      total={marketTotal}
                      pageSizes={MARKET_PAGE_SIZES}
                      loading={catalog.isFetching}
                      onPageChange={setMarketPage}
                      onPageSizeChange={(size) => {
                        setMarketPageSize(size)
                        setMarketPage(1)
                      }}
                    />
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="installed">
          <Card>
            <CardHeader>
              <CardTitle>{t("server.plugins.installed")}</CardTitle>
              <CardDescription>
                {t("server.plugins.installedHint")}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {manifest.isError && (
                <Alert>
                  <AlertDescription>
                    {t("server.plugins.manifestUnavailable")}
                  </AlertDescription>
                </Alert>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-56">
                  <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={installedActorQuery}
                    onChange={(event) => {
                      setInstalledActorQuery(event.target.value)
                      setInstalledPage(1)
                    }}
                    placeholder={t("server.plugins.requestedByPlaceholder")}
                    aria-label={t("server.plugins.requestedByPlaceholder")}
                    className="pl-8"
                  />
                </div>
              </div>
              {installedLoading ? (
                <LoadingState />
              ) : installed.isError ? (
                <ErrorState
                  message={
                    installed.error instanceof Error
                      ? installed.error.message
                      : undefined
                  }
                  onRetry={() => void installed.refetch()}
                />
              ) : rows.length === 0 ? (
                <EmptyState
                  title={t(
                    installedActorQuery.trim()
                      ? "server.plugins.emptyActorFilter"
                      : "server.plugins.emptyInstalled"
                  )}
                />
              ) : (
                <div
                  className={cn(
                    "flex flex-col gap-3",
                    installed.isPlaceholderData && "opacity-60"
                  )}
                  aria-busy={installed.isFetching}
                >
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("server.plugins.name")}</TableHead>
                        <TableHead className="w-28">
                          {t("server.plugins.requestedVersion")}
                        </TableHead>
                        <TableHead className="w-44">
                          {t("server.plugins.installedVersion")}
                        </TableHead>
                        <TableHead className="w-28">
                          {t("server.plugins.status")}
                        </TableHead>
                        <TableHead className="hidden w-32 lg:table-cell">
                          {t("server.plugins.requestedBy")}
                        </TableHead>
                        <TableHead className="hidden w-44 xl:table-cell">
                          {t("server.plugins.createdAt")}
                        </TableHead>
                        <TableHead className="w-24" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {installedRows.map((plugin) => {
                        const name =
                          plugin.pluginName ?? plugin.name ?? plugin.slug ?? "—"
                        const requestedVersion =
                          plugin.requestedVersion ?? plugin.version ?? "—"
                        const installedVersion = plugin.installedVersion ?? "—"
                        const status = plugin.status || "installed"
                        const statusKey = INSTALL_STATUS_LABEL[status]
                        const statusLabel = statusKey ? t(statusKey) : status
                        const next = latest.get(plugin.id)
                        return (
                          <TableRow key={plugin.id}>
                            <TableCell>
                              <div className="flex min-w-0 items-center gap-3">
                                <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
                                  {plugin.iconUrl ? (
                                    <img
                                      src={assetUrl(plugin.iconUrl)}
                                      alt=""
                                      className="size-full object-cover"
                                    />
                                  ) : (
                                    <PuzzleIcon className="size-4 text-muted-foreground" />
                                  )}
                                </div>
                                <div className="flex min-w-0 flex-col">
                                  <div className="flex min-w-0 items-center gap-1.5">
                                    <span className="truncate font-medium">
                                      {name}
                                    </span>
                                    {plugin.dependencyOf && (
                                      <Badge
                                        variant="outline"
                                        className="shrink-0"
                                        title={plugin.dependencyRootName}
                                      >
                                        {t("server.plugins.dependency")}
                                      </Badge>
                                    )}
                                  </div>
                                  {status === "failed" && plugin.message ? (
                                    <span className="line-clamp-1 text-xs text-destructive">
                                      {plugin.message}
                                    </span>
                                  ) : (
                                    <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                                      {plugin.source && (
                                        <PluginSourceIcon
                                          source={plugin.source}
                                          className="size-3"
                                        />
                                      )}
                                      <span className="truncate">
                                        {plugin.source
                                          ? `${sourceLabel(plugin.source)}${
                                              plugin.slug
                                                ? ` · ${plugin.slug}`
                                                : ""
                                            }`
                                          : (plugin.slug ?? "")}
                                      </span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              {requestedVersion}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-xs">
                                  {installedVersion}
                                </span>
                                {next && status === "installed" && (
                                  <Badge
                                    variant="outline"
                                    className="border-amber-500/40 text-amber-600 dark:text-amber-400"
                                  >
                                    {t("server.plugins.updateAvailable", {
                                      version: next,
                                    })}
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant={installStatusVariant(status)}>
                                {statusLabel}
                              </Badge>
                            </TableCell>
                            <TableCell className="hidden text-sm lg:table-cell">
                              {pluginActorLabel(
                                plugin.operationActor ?? actors?.[plugin.id],
                                t
                              )}
                            </TableCell>
                            <TableCell className="hidden text-xs text-muted-foreground xl:table-cell">
                              {formatDateTime(plugin.createdAt)}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center justify-end gap-1">
                                {next && status === "installed" && (
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={t("server.plugins.update")}
                                    disabled={update.isPending}
                                    onClick={() => update.mutate(plugin)}
                                  >
                                    <ArrowUpCircleIcon />
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={t("server.plugins.remove")}
                                  onClick={() => {
                                    setRemoving(plugin)
                                    setRemoveOpen(true)
                                  }}
                                >
                                  <Trash2Icon />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                  {installedTotal > 0 && (
                    <PaginationBar
                      page={installedPage}
                      pageSize={installedPageSize}
                      total={installedTotal}
                      pageSizes={INSTALLED_PAGE_SIZES}
                      loading={installed.isFetching}
                      onPageChange={setInstalledPage}
                      onPageSizeChange={(size) => {
                        setInstalledPageSize(size)
                        setInstalledPage(1)
                      }}
                    />
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={installOpen} onOpenChange={setInstallOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-start gap-3">
              <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
                {installing?.iconUrl ? (
                  <img
                    src={assetUrl(installing.iconUrl)}
                    alt=""
                    className="size-full object-cover"
                  />
                ) : (
                  <PuzzleIcon className="size-6 text-muted-foreground" />
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <DialogTitle className="truncate text-base">
                  {dialogTitle}
                </DialogTitle>
                <DialogDescription className="flex flex-wrap items-center gap-1.5">
                  {installing && (
                    <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium">
                      <PluginSourceIcon
                        source={installing.source}
                        className="size-3"
                      />
                      {sourceLabel(installing.source)}
                    </span>
                  )}
                  {installing?.itemType === "modpack" && (
                    <span className="text-xs text-muted-foreground">
                      {t("server.plugins.typeModpack")}
                    </span>
                  )}
                  {installing?.itemType === "mod" && (
                    <span className="text-xs text-muted-foreground">
                      {t("server.plugins.typeMod")}
                    </span>
                  )}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {installing && displayDescription(installing) && (
            <p className="line-clamp-3 text-sm text-muted-foreground">
              {displayDescription(installing)}
            </p>
          )}

          <div className="divide-y rounded-xl border">
            <InstallFact
              icon={
                installing?.compatibility === "compatible" ? (
                  <CheckCircle2Icon className="size-4" />
                ) : installing?.compatibility === "incompatible" ? (
                  <XCircleIcon className="size-4" />
                ) : (
                  <HelpCircleIcon className="size-4" />
                )
              }
              tone={
                installing?.compatibility === "compatible"
                  ? "success"
                  : installing?.compatibility === "incompatible"
                    ? "error"
                    : "warning"
              }
              primary={dialogCompatibility}
              secondary={dialogReasonText}
            />
            <InstallFact
              icon={<TagIcon className="size-4" />}
              primary={dialogVersion}
              secondary={`MC ${dialogGameVersion || "—"}`}
            />
            <InstallFact
              icon={<ServerIcon className="size-4" />}
              primary={server.data?.name ?? uuid}
              secondary={t("server.plugins.labelServer")}
            />
            {resolve.isFetching && (
              <InstallFact
                icon={<Spinner />}
                primary={t("server.plugins.dependenciesChecking")}
              />
            )}
            {!resolve.isFetching && pendingDependencies.length > 0 && (
              <InstallFact
                icon={<DownloadIcon className="size-4" />}
                tone="warning"
                primary={t("server.plugins.dependenciesWillInstall", {
                  count: pendingDependencies.length,
                })}
                secondary={pendingDependencies
                  .map((entry) =>
                    [entry.name ?? entry.identifier, entry.version]
                      .filter(Boolean)
                      .join(" ")
                  )
                  .join("、")}
              />
            )}
            {!resolve.isFetching && installedDependencies.length > 0 && (
              <InstallFact
                icon={<CheckCircle2Icon className="size-4" />}
                tone="success"
                primary={t("server.plugins.dependenciesAlreadyInstalled", {
                  count: installedDependencies.length,
                })}
                secondary={installedDependencies
                  .map((entry) => entry.name ?? entry.identifier ?? "")
                  .join("、")}
              />
            )}
            {!resolve.isFetching && unresolvedDependencies.length > 0 && (
              <InstallFact
                icon={<AlertTriangleIcon className="size-4" />}
                tone="warning"
                primary={t("server.plugins.dependenciesUnresolved", {
                  count: unresolvedDependencies.length,
                })}
                secondary={unresolvedDependencies
                  .map((entry) => entry.name ?? entry.identifier ?? "")
                  .join("、")}
              />
            )}
          </div>

          {installing?.compatibility === "incompatible" && (
            <Alert variant="destructive">
              <AlertDescription>
                {t("server.plugins.forceInstallWarning")}
              </AlertDescription>
            </Alert>
          )}

          {installing?.itemType === "modpack" && (
            <p className="text-xs text-muted-foreground">
              {t("server.plugins.modpackNote")}
            </p>
          )}

          <p className="text-xs text-muted-foreground">
            {t("server.plugins.installConfirmNote")}
          </p>

          <div className="flex flex-col gap-2">
            <Button
              className="w-full"
              variant={
                installing?.compatibility === "incompatible"
                  ? "destructive"
                  : "default"
              }
              disabled={install.isPending}
              onClick={() => installing && install.mutate(installing)}
            >
              {install.isPending && <Spinner />}
              {installing?.compatibility === "incompatible"
                ? t("server.plugins.forceInstall")
                : t("server.plugins.install")}
            </Button>
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => setInstallOpen(false)}
            >
              {t("common.cancel")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={removeOpen} onOpenChange={setRemoveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.plugins.removeTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.plugins.removeDescription", {
                name:
                  removing?.pluginName ??
                  removing?.name ??
                  removing?.slug ??
                  "",
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoveOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => removing && remove.mutate(removing.id)}
            >
              {remove.isPending && <Spinner />}
              {t("server.plugins.remove")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
