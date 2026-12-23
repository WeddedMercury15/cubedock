import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Link,
  Outlet,
  useNavigate,
  useParams,
  useRouterState,
} from "@tanstack/react-router"
import {
  ActivityIcon,
  AppWindowIcon,
  ArchiveIcon,
  BotIcon,
  CalendarClockIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronsUpDownIcon,
  CopyIcon,
  DatabaseIcon,
  FileIcon,
  LayoutDashboardIcon,
  LineChartIcon,
  MonitorIcon,
  NetworkIcon,
  PlayIcon,
  PuzzleIcon,
  RotateCwIcon,
  ServerIcon,
  SettingsIcon,
  SlidersHorizontalIcon,
  SquareIcon,
  TerminalIcon,
  UsersIcon,
  HistoryIcon,
} from "lucide-react"

import { ErrorState, LoadingState } from "@/components/page-state"
import { serverStatusKey, StatusBadge } from "@/components/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Switch } from "@/components/ui/switch"
import { useServer } from "@/hooks/use-server"
import { useSite } from "@/hooks/use-site"
import { useI18n, type MessageKey } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import type {
  PowerAction,
  ServerDetail,
  ServerStatus,
} from "@/lib/api/types"
import { enterMotion, easeOutExpo } from "@/lib/motion"

function readExpertMode() {
  try {
    const stored = localStorage.getItem("ui")
    return Boolean(stored ? JSON.parse(stored)?.expertMode : false)
  } catch {
    return false
  }
}

export function ServerLayout() {
  const { t } = useI18n()
  const { panelName } = useSite()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const query = useServer(uuid)
  const queryClient = useQueryClient()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const reduceMotion = useReducedMotion()
  const [copied, setCopied] = useState(false)
  const [expertMode, setExpertMode] = useState(readExpertMode)
  const [expertVisible, setExpertVisible] = useState(expertMode)
  const contentRef = useRef<HTMLDivElement>(null)
  const expertRef = useRef<HTMLDivElement>(null)
  const scrollFrame = useRef(0)

  useEffect(() => () => cancelAnimationFrame(scrollFrame.current), [])

  const updateExpertMode = (value: boolean) => {
    setExpertMode(value)
    window.dispatchEvent(new CustomEvent("cubedock:expert-mode", { detail: value }))
    try {
      const stored = localStorage.getItem("ui")
      const parsed = stored ? JSON.parse(stored) : {}
      localStorage.setItem(
        "ui",
        JSON.stringify({ ...parsed, expertMode: value })
      )
    } catch {
      localStorage.setItem("ui", JSON.stringify({ expertMode: value }))
    }

    cancelAnimationFrame(scrollFrame.current)
    const el = contentRef.current
    if (value || !el || reduceMotion) {
      setExpertVisible(value)
      return
    }

    // Move into the post-collapse scroll range first so the shrinking height can't clamp scrollTop.
    const maxAfter = Math.max(
      0,
      el.scrollHeight - (expertRef.current?.offsetHeight ?? 0) - el.clientHeight
    )
    const target = Math.min(el.scrollTop, maxAfter)
    if (target >= el.scrollTop - 1) {
      setExpertVisible(false)
      return
    }

    const from = el.scrollTop
    const distance = from - target
    const duration = Math.min(260, Math.max(120, distance * 0.4))
    const start = performance.now()
    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      el.scrollTop = from - distance * (1 - (1 - progress) ** 3)
      if (progress < 1) {
        scrollFrame.current = requestAnimationFrame(step)
      } else {
        setExpertVisible(false)
      }
    }
    scrollFrame.current = requestAnimationFrame(step)
  }
  const embedded =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("embed") === "1"

  const power = useMutation({
    mutationFn: (action: PowerAction) => serversApi.power(uuid, action),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["server", uuid] }),
  })

  if (embedded) {
    return (
      <main className="min-h-svh p-4">
        <Outlet />
      </main>
    )
  }

  if (query.isLoading) {
    return <LoadingState />
  }

  if (query.isError || !query.data) {
    return (
      <div className="p-6">
        <ErrorState
          message={
            query.error instanceof Error ? query.error.message : undefined
          }
          onRetry={() => void query.refetch()}
        />
      </div>
    )
  }

  const server = query.data
  const isRunning = server.status === "running"
  const address = server.address || server.primaryAddress

  const items = [
    {
      to: `/servers/${uuid}`,
      label: t("common.overview"),
      icon: LayoutDashboardIcon,
      active: pathname === `/servers/${uuid}`,
      group: "daily",
    },
    {
      to: `/servers/${uuid}/ai`,
      label: t("server.tabs.ai"),
      icon: BotIcon,
      active: pathname.startsWith(`/servers/${uuid}/ai`),
      group: "daily",
    },
    {
      to: `/servers/${uuid}/console`,
      label: t("server.tabs.console"),
      icon: TerminalIcon,
      active: pathname.startsWith(`/servers/${uuid}/console`),
      group: "daily",
    },
    {
      to: `/servers/${uuid}/files`,
      label: t("server.tabs.files"),
      icon: FileIcon,
      active: pathname.startsWith(`/servers/${uuid}/files`),
      group: "daily",
    },
    {
      to: `/servers/${uuid}/plugins`,
      label: t("server.tabs.plugins"),
      icon: PuzzleIcon,
      active: pathname.startsWith(`/servers/${uuid}/plugins`),
      group: "daily",
    },
    {
      to: `/servers/${uuid}/mgmt-panels`,
      label: t("server.tabs.mgmtPanels"),
      icon: AppWindowIcon,
      active: pathname.startsWith(`/servers/${uuid}/mgmt-panels`),
      group: "daily",
    },
    {
      to: `/servers/${uuid}/backups`,
      label: t("server.tabs.backups"),
      icon: ArchiveIcon,
      active: pathname.startsWith(`/servers/${uuid}/backups`),
      group: "daily",
    },
    {
      to: `/servers/${uuid}/settings`,
      label: t("server.tabs.settings"),
      icon: SettingsIcon,
      active: pathname.startsWith(`/servers/${uuid}/settings`),
      group: "daily",
    },
    {
      to: `/servers/${uuid}/databases`,
      label: t("server.tabs.databases"),
      icon: DatabaseIcon,
      active: pathname.startsWith(`/servers/${uuid}/databases`),
      group: "data",
    },
    {
      to: `/servers/${uuid}/snapshots`,
      label: t("server.tabs.snapshots"),
      icon: HistoryIcon,
      active: pathname.startsWith(`/servers/${uuid}/snapshots`),
      group: "data",
    },
    {
      to: `/servers/${uuid}/subusers`,
      label: t("server.tabs.subusers"),
      icon: UsersIcon,
      active: pathname.startsWith(`/servers/${uuid}/subusers`),
      group: "ops",
    },
    {
      to: `/servers/${uuid}/network`,
      label: t("server.tabs.network"),
      icon: NetworkIcon,
      active: pathname.startsWith(`/servers/${uuid}/network`),
      group: "ops",
    },
    {
      to: `/servers/${uuid}/schedules`,
      label: t("server.tabs.schedules"),
      icon: CalendarClockIcon,
      active: pathname.startsWith(`/servers/${uuid}/schedules`),
      group: "ops",
    },
    {
      to: `/servers/${uuid}/startup`,
      label: t("server.tabs.startup"),
      icon: SlidersHorizontalIcon,
      active: pathname.startsWith(`/servers/${uuid}/startup`),
      group: "ops",
    },
    {
      to: `/servers/${uuid}/activity`,
      label: t("server.tabs.activity"),
      icon: ActivityIcon,
      active: pathname.startsWith(`/servers/${uuid}/activity`),
      group: "ops",
    },
    {
      to: `/servers/${uuid}/metrics`,
      label: t("server.tabs.metrics"),
      icon: LineChartIcon,
      active: pathname.startsWith(`/servers/${uuid}/metrics`),
      group: "ops",
    },
  ]

  const dailyGroup = {
    key: "daily",
    items: items.filter((item) => item.group === "daily"),
  }

  const expertGroups = [
    {
      key: "data",
      label: t("server.navGroups.data"),
      items: items.filter((item) => item.group === "data"),
    },
    {
      key: "ops",
      label: t("server.navGroups.ops"),
      items: items.filter((item) => item.group === "ops"),
    },
  ]

  const renderGroup = (group: {
    key: string
    label?: string
    items: typeof items
  }) => (
    <SidebarGroup key={group.key}>
      {group.label && <SidebarGroupLabel>{group.label}</SidebarGroupLabel>}
      <SidebarGroupContent>
        <SidebarMenu>
          {group.items.map((item) => (
            <SidebarMenuItem key={item.to}>
              <SidebarMenuButton
                isActive={item.active}
                tooltip={item.label}
                render={<Link to={item.to} />}
              >
                <item.icon />
                <span>{item.label}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )

  const expertMotion = reduceMotion
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
      }
    : {
        initial: { height: 0, opacity: 0 },
        animate: { height: "auto", opacity: 1 },
        exit: { height: 0, opacity: 0 },
      }

  return (
    <SidebarProvider>
      <Sidebar variant="sidebar" collapsible="icon">
        <SidebarHeader className="gap-3">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" render={<Link to="/" />}>
                <span className="flex size-7 shrink-0 items-center justify-center">
                  <img
                    src="/brand/logo.png"
                    alt=""
                    className="size-6 object-contain"
                  />
                </span>
                <div className="flex max-w-[240px] min-w-0 flex-col gap-0.5 overflow-hidden leading-none transition-[max-width,opacity] duration-200 ease-linear group-data-[collapsible=icon]:max-w-0 group-data-[collapsible=icon]:opacity-0">
                  <span className="truncate font-heading text-sm font-semibold">
                    {panelName}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {t("common.servers")}
                  </span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          <ServerSwitcher server={server} pathname={pathname} />
        </SidebarHeader>
        <SidebarContent ref={contentRef}>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip={t("server.back")}
                    render={<Link to="/servers" />}
                  >
                    <ChevronLeftIcon />
                    <span>{t("server.back")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          {renderGroup(dailyGroup)}
          <AnimatePresence initial={false}>
            {expertVisible && (
              <motion.div
                key="expert-mode"
                ref={expertRef}
                {...expertMotion}
                transition={{ duration: 0.2, ease: easeOutExpo }}
                className="shrink-0 overflow-hidden"
              >
                {expertGroups.map(renderGroup)}
              </motion.div>
            )}
          </AnimatePresence>
        </SidebarContent>
        <SidebarSeparator />
        <SidebarFooter>
          {/* Expert mode: one nav-style button. Icon stays, label collapses with
              max-width/opacity like every other nav item; click opens a popover. */}
          <Popover>
            <PopoverTrigger
              openOnHover
              delay={200}
              closeDelay={150}
              render={
                <SidebarMenuButton
                  aria-label={t("server.expertMode")}
                />
              }
            >
              <SlidersHorizontalIcon />
              <span className="min-w-0 truncate transition-[max-width,opacity] duration-200 ease-linear group-data-[collapsible=icon]:max-w-0 group-data-[collapsible=icon]:opacity-0">
                {t("server.expertMode")}
              </span>
            </PopoverTrigger>
            <PopoverContent side="right" align="start" className="w-60">
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium">
                    {t("server.expertMode")}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("server.expertModeHint")}
                  </span>
                </div>
                <Switch
                  size="sm"
                  checked={expertMode}
                  aria-label={t("server.expertMode")}
                  onCheckedChange={(checked) =>
                    updateExpertMode(Boolean(checked))
                  }
                />
              </div>
            </PopoverContent>
          </Popover>

          {/* Expanded only: address / copy feedback */}
          <div className="flex flex-col gap-2 group-data-[collapsible=icon]:hidden">
            {address && (
              <Button
                variant="outline"
                size="sm"
                className="justify-between"
                onClick={async () => {
                  await navigator.clipboard.writeText(address)
                  setCopied(true)
                  window.setTimeout(() => setCopied(false), 1500)
                }}
              >
                <span className="truncate font-mono text-xs">{address}</span>
                <CopyIcon />
              </Button>
            )}
            {copied && (
              <span className="text-xs text-muted-foreground">
                {t("server.addressCopied")}
              </span>
            )}
          </div>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="sticky top-0 z-40 flex h-14 shrink-0 flex-wrap items-center gap-2 border-b bg-background/80 px-3 backdrop-blur md:px-4">
          <SidebarTrigger />
          <span className="truncate text-sm font-medium">{server.name}</span>
          <StatusBadge status={server.status} />
          <div className="ml-auto flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon-sm"
              nativeButton={false}
              aria-label={t("desktop.title")}
              render={<Link to="/servers/$uuid/desktop" params={{ uuid }} />}
            >
              <MonitorIcon />
            </Button>
            <Button
              size="sm"
              variant={isRunning ? "outline" : "default"}
              disabled={power.isPending}
              onClick={() => power.mutate(isRunning ? "stop" : "start")}
            >
              {isRunning ? <SquareIcon /> : <PlayIcon />}
              {isRunning ? t("server.power.stop") : t("server.power.start")}
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("server.power.restart")}
              disabled={power.isPending}
              onClick={() => power.mutate("restart")}
            >
              <RotateCwIcon />
            </Button>
          </div>
        </header>
        {power.isError && (
          <div className="px-4 pt-4">
            <Alert variant="destructive">
              <AlertDescription>
                {power.error instanceof Error
                  ? power.error.message
                  : t("error.generic")}
              </AlertDescription>
            </Alert>
          </div>
        )}
        <main className="flex flex-1 flex-col p-4 md:p-6">
          <motion.div
            key={
              pathname.startsWith(`/servers/${uuid}/mgmt-panels`)
                ? `/servers/${uuid}/mgmt-panels`
                : pathname
            }
            {...enterMotion(Boolean(reduceMotion))}
            className="flex min-h-0 flex-1 flex-col"
          >
            <Outlet />
          </motion.div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}

function statusDotClass(status: ServerStatus) {
  switch (status) {
    case "running":
      return "bg-emerald-500"
    case "starting":
    case "stopping":
    case "installing":
      return "animate-pulse bg-amber-500"
    case "suspended":
    case "error":
      return "bg-destructive"
    default:
      return "bg-muted-foreground/40"
  }
}

function statusLabel(status: ServerStatus) {
  return `servers.status.${serverStatusKey(status)}` as MessageKey
}

function ServerStatusIcon({
  status,
  active = false,
}: {
  status: ServerStatus
  active?: boolean
}) {
  return (
    <span className="relative flex size-5 shrink-0 items-center justify-center">
      <ServerIcon
        className={`size-5! ${active ? "text-primary" : "text-muted-foreground"}`}
      />
      <span
        className={`absolute -right-0.5 -bottom-0.5 size-1.5 rounded-full ring-2 ring-background ${statusDotClass(status)}`}
      />
    </span>
  )
}

function ServerSwitcher({
  server,
  pathname,
}: {
  server: ServerDetail
  pathname: string
}) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const servers = useQuery({
    queryKey: ["servers"],
    queryFn: () => serversApi.list(),
    staleTime: 30_000,
  })
  const rows = servers.data?.results ?? []
  const base = `/servers/${server.uuid}`
  const suffix = pathname.startsWith(base) ? pathname.slice(base.length) : ""

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <SidebarMenuButton
            aria-label={server.name}
            title={server.name}
            className="h-auto gap-2 rounded-lg border bg-sidebar-accent/50 py-[5px] pr-[5px] pl-[9px] hover:bg-sidebar-accent data-popup-open:bg-sidebar-accent group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-1!"
            data-sidebar="menu-button"
          />
        }
      >
        <ServerStatusIcon status={server.status} active />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          {server.name}
        </span>
        <ChevronsUpDownIcon className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={8}
        className="w-72 max-w-[calc(100vw-2rem)]"
      >
        {rows.length === 0 ? (
          <div className="px-2 py-3 text-center text-xs text-muted-foreground">
            {servers.isLoading ? t("common.loading") : t("common.empty")}
          </div>
        ) : (
          rows.map((item) => {
            const current = item.uuid === server.uuid
            return (
              <DropdownMenuItem
                key={item.uuid}
                aria-current={current ? "true" : undefined}
                className="gap-2 rounded-lg p-1.5"
                onClick={() => {
                  void navigate({ to: `/servers/${item.uuid}${suffix}` })
                }}
              >
                <ServerStatusIcon status={item.status} active={current} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm leading-tight font-medium">
                    {item.name}
                  </span>
                  <span className="mt-1 block truncate text-[0.8125rem] leading-tight text-muted-foreground">
                    {[
                      item.game || item.templateName,
                      t(statusLabel(item.status)),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <CheckIcon
                  className={
                    current
                      ? "size-3.5 shrink-0 text-primary"
                      : "invisible size-3.5 shrink-0"
                  }
                />
              </DropdownMenuItem>
            )
          })
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
