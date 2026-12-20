import { useEffect, useMemo, useState, type ComponentType } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useNavigate, useParams } from "@tanstack/react-router"
import {
  ExternalLinkIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react"
import { Maximize2Icon, Minimize2Icon, XIcon } from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertAction, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n, type MessageKey } from "@/i18n"
import {
  mgmtPanelsApi,
  type MgmtPanel,
  type MgmtPanelActionResult,
} from "@/lib/api/mgmt-panels"
import { cn } from "@/lib/utils"
import { ServerConsolePage } from "./console"
import { DstPanelPage } from "./dst-panel"
import { MinecraftSettingsPanelPage } from "./minecraft-settings-panel"
import { ServerPlayersPage } from "./players"
import { SatisfactoryPanelPage } from "./satisfactory-panel"

const NATIVE_VIEWS: Record<string, ComponentType> = {
  "minecraft-players": ServerPlayersPage,
  "rcon-console": ServerConsolePage,
  "minecraft-settings": MinecraftSettingsPanelPage,
  "satisfactory-api": SatisfactoryPanelPage,
  "dst-control": DstPanelPage,
}

export function ServerMgmtPanelsPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as {
    uuid?: string
    panelId?: string
  }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  // The selected panel is derived from the URL so clicking a tab updates the
  // content in the same render as the navigation. Keeping a mirrored useState
  // here caused a race: setSelected() ran, but the sync effect below restored
  // the old panel from localStorage before the URL change settled, so the
  // first click only changed the URL and the second click actually switched.
  const selected = params.panelId ?? ""
  const [catalogOpen, setCatalogOpen] = useState(false)
  const [removing, setRemoving] = useState<MgmtPanel | null>(null)
  const [message, setMessage] = useState("")
  const [messageError, setMessageError] = useState(false)
  const [frameUrl, setFrameUrl] = useState("")
  const [frameLoading, setFrameLoading] = useState(false)
  const [frameError, setFrameError] = useState("")
  const [frameNonce, setFrameNonce] = useState(0)
  const [focusMode, setFocusMode] = useState(false)
  const [openListGuideDismissed, setOpenListGuideDismissed] = useState(() => {
    try {
      return localStorage.getItem("np:mgmt-openlist-guide-dismissed") === "1"
    } catch {
      return false
    }
  })

  const panels = useQuery({
    queryKey: ["server", uuid, "mgmt-panels"],
    queryFn: () => mgmtPanelsApi.list(uuid, "all"),
    enabled: Boolean(uuid),
  })

  const rows = panels.data?.results ?? []
  const installed = useMemo(
    () =>
      rows.filter(
        (panel) =>
          panel.enabled &&
          (!panel.catalogState || panel.catalogState === "ready")
      ),
    [rows]
  )
  const catalog = useMemo(
    () =>
      rows.filter(
        (panel) =>
          !panel.enabled &&
          panel.available !== false &&
          panel.catalogVisible !== false &&
          (!panel.catalogState || panel.catalogState === "ready")
      ),
    [rows]
  )

  const active =
    installed.find((panel) => panel.id === selected) ?? installed[0]
  const activeVersionItems = Object.fromEntries(
    (active?.packageVersions ?? []).map((version) => [
      version.version,
      `v${version.version}${
        version.recommended
          ? ` · ${t("server.mgmtPanels.versionRecommended")}`
          : ""
      }`,
    ])
  )

  useEffect(() => {
    if (selected && installed.some((panel) => panel.id === selected)) {
      try {
        localStorage.setItem(`np:mgmt-panel:last:${uuid}`, selected)
      } catch {
        // ignore storage failures
      }
      return
    }
    if (installed.length === 0) {
      return
    }
    let next = installed[0].id
    try {
      const stored = localStorage.getItem(`np:mgmt-panel:last:${uuid}`)
      if (stored && installed.some((panel) => panel.id === stored)) {
        next = stored
      }
    } catch {
      // ignore storage failures
    }
    try {
      localStorage.setItem(`np:mgmt-panel:last:${uuid}`, next)
    } catch {
      // ignore storage failures
    }
    if (next !== params.panelId) {
      void navigate({
        to: "/servers/$uuid/mgmt-panels/{-$panelId}",
        params: { uuid, panelId: next },
        replace: true,
      })
    }
  }, [installed, selected, navigate, params.panelId, uuid])

  useEffect(() => {
    const panel = active
    if (!panel || panel.kind !== "external" || !panel.proxyPrefix) {
      setFrameUrl("")
      setFrameError("")
      setFrameLoading(false)
      return
    }

    let cancelled = false
    setFrameLoading(true)
    setFrameError("")
    setFrameUrl("")
    void mgmtPanelsApi
      .embedInfo(uuid, panel)
      .then((url) => {
        if (cancelled) {
          return
        }
        if (!url) {
          setFrameError(t("server.mgmtPanels.embedUnavailable"))
          return
        }
        setFrameUrl(url)
      })
      .catch((cause) => {
        if (!cancelled) {
          setFrameError(
            cause instanceof Error
              ? cause.message
              : t("server.mgmtPanels.embedUnavailable")
          )
        }
      })
      .finally(() => {
        if (!cancelled) {
          setFrameLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [active, frameNonce, t, uuid])

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["server", uuid, "mgmt-panels"] })

  function showResult(
    result: MgmtPanelActionResult | undefined,
    fallback: string
  ) {
    if (!result) {
      setMessage(fallback)
      setMessageError(false)
      return
    }
    if (result.processAction === "reinstall") {
      setMessage(
        result.processMessage || t("server.mgmtPanels.installedRequiresRestart")
      )
      setMessageError(true)
      return
    }
    if (result.requiresGameRestart) {
      setMessage(t("server.mgmtPanels.installedRequiresRestart"))
      setMessageError(true)
      return
    }
    setMessage(fallback)
    setMessageError(false)
  }

  const install = useMutation({
    mutationFn: ({ panel, version }: { panel: MgmtPanel; version: string }) =>
      mgmtPanelsApi.enable(uuid, panel.id, version || undefined),
    onSuccess: async (result, variables) => {
      setCatalogOpen(false)
      showResult(result, t("server.mgmtPanels.installed"))
      await invalidate()
      void navigate({
        to: "/servers/$uuid/mgmt-panels/{-$panelId}",
        params: { uuid, panelId: variables.panel.id },
        replace: true,
      })
    },
    onError: (cause) => {
      setMessage(
        cause instanceof Error
          ? cause.message
          : t("server.mgmtPanels.toggleFailed")
      )
      setMessageError(true)
    },
  })

  const remove = useMutation({
    mutationFn: (panel: MgmtPanel) => mgmtPanelsApi.disable(uuid, panel.id),
    onSuccess: async (result) => {
      setRemoving(null)
      showResult(result, t("server.mgmtPanels.uninstalled"))
      await invalidate()
    },
    onError: (cause) => {
      setMessage(
        cause instanceof Error
          ? cause.message
          : t("server.mgmtPanels.toggleFailed")
      )
      setMessageError(true)
    },
  })

  const switchVersion = useMutation({
    mutationFn: ({ panel, version }: { panel: MgmtPanel; version: string }) =>
      mgmtPanelsApi.switchVersion(uuid, panel.id, version),
    onSuccess: async (result, variables) => {
      showResult(
        result,
        t("server.mgmtPanels.installedWithVersion", {
          version: variables.version,
        })
      )
      await invalidate()
    },
    onError: (cause) => {
      setMessage(
        cause instanceof Error
          ? cause.message
          : t("server.mgmtPanels.toggleFailed")
      )
      setMessageError(true)
    },
  })

  function selectPanel(panel: MgmtPanel) {
    setMessage("")
    try {
      localStorage.setItem(`np:mgmt-panel:last:${uuid}`, panel.id)
    } catch {
      // ignore storage failures
    }
    void navigate({
      to: "/servers/$uuid/mgmt-panels/{-$panelId}",
      params: { uuid, panelId: panel.id },
      replace: true,
    })
  }

  function dismissOpenListGuide() {
    setOpenListGuideDismissed(true)
    try {
      localStorage.setItem("np:mgmt-openlist-guide-dismissed", "1")
    } catch {
      // ignore storage failures
    }
  }

  function panelName(panel: MgmtPanel) {
    if (panel.nameKey) {
      return t(panel.nameKey as MessageKey, {
        defaultValue: panel.name || panel.id,
      })
    }
    return panel.name || panel.id
  }

  function panelDescription(panel: MgmtPanel) {
    if (panel.descriptionKey) {
      return t(panel.descriptionKey as MessageKey, { defaultValue: "" })
    }
    return ""
  }

  if (panels.isLoading) {
    return <LoadingState />
  }

  if (panels.isError) {
    return (
      <ErrorState
        message={
          panels.error instanceof Error ? panels.error.message : undefined
        }
        onRetry={() => void panels.refetch()}
      />
    )
  }

  const NativeView = active?.componentKey
    ? NATIVE_VIEWS[active.componentKey]
    : undefined

  return (
    <div className={cn("flex flex-col gap-4", focusMode && "fixed inset-0 z-50 bg-background p-4 overflow-auto")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.mgmtPanels.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.mgmtPanels.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {active && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setFocusMode((value) => !value)}
              aria-label={
                focusMode
                  ? t("server.focus.exit")
                  : t("server.focus.enter")
              }
            >
              {focusMode ? <Minimize2Icon /> : <Maximize2Icon />}
              {focusMode
                ? t("server.focus.exit")
                : t("server.focus.enter")}
            </Button>
          )}
          <Button size="sm" onClick={() => setCatalogOpen(true)}>
            <PlusIcon />
            {t("server.mgmtPanels.openCatalog")}
          </Button>
        </div>
      </div>

      {message && (
        <Alert variant={messageError ? "destructive" : "default"}>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      {rows.length === 0 ? (
        <EmptyState title={t("server.mgmtPanels.empty")} />
      ) : installed.length === 0 ? (
        <EmptyState
          title={t("server.mgmtPanels.emptyInstalled")}
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCatalogOpen(true)}
            >
              {t("server.mgmtPanels.openCatalog")}
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Tabs
              value={active?.id ?? ""}
              onValueChange={(value) => {
                const panel = installed.find((item) => item.id === value)
                if (panel) selectPanel(panel)
              }}
            >
              <TabsList variant="line">
                {installed.map((panel) => (
                  <TabsTrigger key={panel.id} value={panel.id}>
                    {panelName(panel)}
                    {panel.kind === "external" && (
                      <span className="text-[10px] opacity-70">
                        {t("server.mgmtPanels.kindExternal")}
                      </span>
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            {!openListGuideDismissed && active?.id === "openlist" && (
              <Alert className="mb-3">
                <AlertTitle>
                  {t("server.mgmtPanels.openlist.guideTitle")}
                </AlertTitle>
                <AlertDescription className="whitespace-pre-wrap">
                  {t("server.mgmtPanels.openlist.guideBody")}
                </AlertDescription>
                <AlertAction>
                  <div className="flex items-center gap-2">
                    <a
                      className="text-sm underline"
                      href="https://api.oplist.org"
                      target="_blank"
                      rel="noreferrer"
                    >
                      {t("server.mgmtPanels.openlist.guideLink")}
                    </a>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={dismissOpenListGuide}
                      aria-label={t("common.close")}
                    >
                      <XIcon />
                    </Button>
                  </div>
                </AlertAction>
              </Alert>
            )}
            {active && (
              <div className="ml-auto flex items-center gap-2">
                {active.packageVersions &&
                  active.packageVersions.length > 1 && (
                    <Select
                      items={activeVersionItems}
                      value={active.installedPackageVersion || ""}
                      onValueChange={(value) => {
                        if (
                          !value ||
                          value === active.installedPackageVersion
                        ) {
                          return
                        }
                        switchVersion.mutate({ panel: active, version: value })
                      }}
                    >
                      <SelectTrigger className="w-40" size="sm">
                        <SelectValue
                          placeholder={t("server.mgmtPanels.versionLabel")}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {active.packageVersions.map((version) => (
                            <SelectItem
                              key={version.version}
                              value={version.version}
                            >
                              v{version.version}
                              {version.recommended
                                ? ` · ${t("server.mgmtPanels.versionRecommended")}`
                                : ""}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  )}
                {active.kind === "external" && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setFrameNonce((value) => value + 1)}
                    >
                      <RefreshCwIcon />
                      {t("server.mgmtPanels.refreshPanel")}
                    </Button>
                    {frameUrl && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          window.open(frameUrl, "_blank", "noopener")
                        }
                      >
                        <ExternalLinkIcon />
                        {t("server.mgmtPanels.openInNewTab")}
                      </Button>
                    )}
                  </>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={remove.isPending}
                  onClick={() => setRemoving(active)}
                >
                  <Trash2Icon />
                  {t("server.mgmtPanels.uninstall")}
                </Button>
              </div>
            )}
          </div>

          {active?.kind === "external" ? (
            <div className="relative flex min-h-[60vh] flex-col overflow-hidden rounded-lg border">
              {frameLoading && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70">
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Spinner />
                    {t("server.mgmtPanels.embedLoading")}
                  </span>
                </div>
              )}
              {frameError ? (
                <div className="flex flex-1 items-center justify-center p-6">
                  <p className="text-sm text-muted-foreground">{frameError}</p>
                </div>
              ) : frameUrl ? (
                <iframe
                  key={frameUrl}
                  src={frameUrl}
                  title={panelName(active)}
                  className="min-h-[60vh] w-full flex-1 border-0"
                />
              ) : null}
            </div>
          ) : NativeView ? (
            <NativeView />
          ) : active?.kind === "native" ? (
            <EmptyState
              title={t("server.mgmtPanels.embedUnavailable")}
              description={
                active.componentKey === "clouddrive-native"
                  ? panelDescription(active) || undefined
                  : undefined
              }
            />
          ) : (
            <EmptyState title={t("server.mgmtPanels.noSelection")} />
          )}
        </>
      )}

      <Dialog open={catalogOpen} onOpenChange={setCatalogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("server.mgmtPanels.installTab")}</DialogTitle>
            <DialogDescription>
              {t("server.mgmtPanels.installHint")}
            </DialogDescription>
          </DialogHeader>
          {catalog.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              {t("server.mgmtPanels.allInstalled")}
            </p>
          ) : (
            <div className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto">
              {catalog.map((panel) => (
                <InstallRow
                  key={panel.id}
                  panel={panel}
                  name={panelName(panel)}
                  description={panelDescription(panel)}
                  pending={install.isPending}
                  onInstall={(version) => install.mutate({ panel, version })}
                />
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("server.mgmtPanels.uninstall")}</DialogTitle>
            <DialogDescription>
              {removing ? panelName(removing) : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRemoving(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => removing && remove.mutate(removing)}
            >
              {remove.isPending && <Spinner />}
              {t("server.mgmtPanels.uninstall")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={switchVersion.isPending} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {t("server.mgmtPanels.switchProgressTitle", {
                version: switchVersion.variables?.version,
              })}
            </DialogTitle>
          </DialogHeader>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner />
            {t("server.mgmtPanels.switchProgressWorking")}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function InstallRow({
  panel,
  name,
  description,
  pending,
  onInstall,
}: {
  panel: MgmtPanel
  name: string
  description: string
  pending: boolean
  onInstall: (version: string) => void
}) {
  const { t } = useI18n()
  const versions = panel.packageVersions ?? []
  const recommended =
    versions.find((version) => version.recommended)?.version ??
    panel.defaultPackageVersion ??
    versions[0]?.version ??
    ""
  const [version, setVersion] = useState(recommended)
  const versionItems = Object.fromEntries(
    versions.map((item) => [
      item.version,
      `v${item.version}${
        item.recommended
          ? ` · ${t("server.mgmtPanels.versionRecommended")}`
          : ""
      }`,
    ])
  )

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          {name}
          <Badge variant="secondary">
            {panel.kind === "native"
              ? t("server.mgmtPanels.kindNative")
              : t("server.mgmtPanels.kindExternal")}
          </Badge>
        </span>
        {description && (
          <span className="text-xs text-muted-foreground">{description}</span>
        )}
      </div>
      {versions.length > 1 && (
        <Select
          items={versionItems}
          value={version}
          onValueChange={(value) => setVersion(value ?? "")}
        >
          <SelectTrigger className="w-36" size="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {versions.map((item) => (
                <SelectItem key={item.version} value={item.version}>
                  v{item.version}
                  {item.recommended
                    ? ` · ${t("server.mgmtPanels.versionRecommended")}`
                    : ""}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}
      <Button
        size="sm"
        disabled={
          pending ||
          Boolean(panel.catalogState && panel.catalogState !== "ready")
        }
        onClick={() => onInstall(version)}
      >
        {pending ? <Spinner /> : null}
        {panel.catalogState && panel.catalogState !== "ready"
          ? t("server.mgmtPanels.comingSoon")
          : t("server.mgmtPanels.install")}
      </Button>
    </div>
  )
}
