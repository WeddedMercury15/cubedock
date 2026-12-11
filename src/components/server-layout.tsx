import { useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Link, Outlet, useParams, useRouterState } from "@tanstack/react-router"
import {
  ActivityIcon,
  AppWindowIcon,
  ArchiveIcon,
  BotIcon,
  CalendarClockIcon,
  ChevronLeftIcon,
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
  SettingsIcon,
  SlidersHorizontalIcon,
  SquareIcon,
  TerminalIcon,
  UsersIcon,
  HistoryIcon,
} from "lucide-react"

import { ErrorState, LoadingState } from "@/components/page-state"
import { StatusBadge } from "@/components/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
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
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Switch } from "@/components/ui/switch"
import { useServer } from "@/hooks/use-server"
import { useSite } from "@/hooks/use-site"
import { useI18n } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import type { PowerAction } from "@/lib/api/types"
import { springGentle } from "@/lib/motion"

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
  const updateExpertMode = (value: boolean) => {
    setExpertMode(value)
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
      to: `/server/${uuid}`,
      label: t("common.overview"),
      icon: LayoutDashboardIcon,
      active: pathname === `/server/${uuid}`,
      group: "daily",
    },
    {
      to: `/server/${uuid}/ai`,
      label: t("server.tabs.ai"),
      icon: BotIcon,
      active: pathname.startsWith(`/server/${uuid}/ai`),
      group: "daily",
    },
    {
      to: `/server/${uuid}/console`,
      label: t("server.tabs.console"),
      icon: TerminalIcon,
      active: pathname.startsWith(`/server/${uuid}/console`),
      group: "daily",
    },
    {
      to: `/server/${uuid}/files`,
      label: t("server.tabs.files"),
      icon: FileIcon,
      active: pathname.startsWith(`/server/${uuid}/files`),
      group: "daily",
    },
    {
      to: `/server/${uuid}/plugins`,
      label: t("server.tabs.plugins"),
      icon: PuzzleIcon,
      active: pathname.startsWith(`/server/${uuid}/plugins`),
      group: "daily",
    },
    {
      to: `/server/${uuid}/mgmt-panels`,
      label: t("server.tabs.mgmtPanels"),
      icon: AppWindowIcon,
      active: pathname.startsWith(`/server/${uuid}/mgmt-panels`),
      group: "daily",
    },
    {
      to: `/server/${uuid}/backups`,
      label: t("server.tabs.backups"),
      icon: ArchiveIcon,
      active: pathname.startsWith(`/server/${uuid}/backups`),
      group: "daily",
    },
    {
      to: `/server/${uuid}/settings`,
      label: t("server.tabs.settings"),
      icon: SettingsIcon,
      active: pathname.startsWith(`/server/${uuid}/settings`),
      group: "daily",
    },
    {
      to: `/server/${uuid}/databases`,
      label: t("server.tabs.databases"),
      icon: DatabaseIcon,
      active: pathname.startsWith(`/server/${uuid}/databases`),
      group: "data",
    },
    {
      to: `/server/${uuid}/snapshots`,
      label: t("server.tabs.snapshots"),
      icon: HistoryIcon,
      active: pathname.startsWith(`/server/${uuid}/snapshots`),
      group: "data",
    },
    {
      to: `/server/${uuid}/subusers`,
      label: t("server.tabs.subusers"),
      icon: UsersIcon,
      active: pathname.startsWith(`/server/${uuid}/subusers`),
      group: "ops",
    },
    {
      to: `/server/${uuid}/network`,
      label: t("server.tabs.network"),
      icon: NetworkIcon,
      active: pathname.startsWith(`/server/${uuid}/network`),
      group: "ops",
    },
    {
      to: `/server/${uuid}/schedules`,
      label: t("server.tabs.schedules"),
      icon: CalendarClockIcon,
      active: pathname.startsWith(`/server/${uuid}/schedules`),
      group: "ops",
    },
    {
      to: `/server/${uuid}/startup`,
      label: t("server.tabs.startup"),
      icon: SlidersHorizontalIcon,
      active: pathname.startsWith(`/server/${uuid}/startup`),
      group: "ops",
    },
    {
      to: `/server/${uuid}/activity`,
      label: t("server.tabs.activity"),
      icon: ActivityIcon,
      active: pathname.startsWith(`/server/${uuid}/activity`),
      group: "ops",
    },
    {
      to: `/server/${uuid}/metrics`,
      label: t("server.tabs.metrics"),
      icon: LineChartIcon,
      active: pathname.startsWith(`/server/${uuid}/metrics`),
      group: "ops",
    },
  ]

  const groups: { key: string; label?: string; items: typeof items }[] = [
    { key: "daily", items: items.filter((item) => item.group === "daily") },
    ...(expertMode
      ? [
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
      : []),
  ]

  return (
    <SidebarProvider>
      <Sidebar variant="inset" collapsible="icon">
        <SidebarHeader className="gap-3">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" render={<Link to="/" />}>
                <img
                  src="/brand/logo.png"
                  alt=""
                  className="size-7 rounded-[7px] object-cover"
                />
                <div className="flex flex-col gap-0.5 leading-none">
                  <span className="font-heading text-sm font-semibold">
                    {panelName}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("common.servers")}
                  </span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          <Link
            to="/servers"
            className="flex items-center gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <ChevronLeftIcon className="size-3.5" />
            {t("server.back")}
          </Link>
          <div className="flex flex-col gap-1.5 px-2">
            <span className="truncate font-heading text-sm font-semibold">
              {server.name}
            </span>
            <StatusBadge status={server.status} />
          </div>
        </SidebarHeader>
        <SidebarContent>
          {groups.map((group) => (
            <SidebarGroup key={group.key}>
              {group.label && (
                <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              )}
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
          ))}
        </SidebarContent>
        <SidebarFooter className="group-data-[collapsible=icon]:hidden">
          <div className="flex items-center justify-between gap-2 px-2">
            <span
              className="flex items-center gap-1.5 text-xs text-muted-foreground"
              title={t("server.expertModeHint")}
            >
              <SlidersHorizontalIcon className="size-3.5" />
              {t("server.expertMode")}
            </span>
            <Switch
              size="sm"
              checked={expertMode}
              aria-label={t("server.expertMode")}
              onCheckedChange={(checked) => updateExpertMode(Boolean(checked))}
            />
          </div>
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
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="flex h-14 shrink-0 flex-wrap items-center gap-2 border-b px-3 md:px-4">
          <SidebarTrigger />
          <span className="truncate text-sm font-medium">{server.name}</span>
          <StatusBadge status={server.status} />
          <div className="ml-auto flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("desktop.title")}
              render={<Link to="/server/$uuid/desktop" params={{ uuid }} />}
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
        <main className="flex-1 p-4 md:p-6">
          <motion.div
            key={pathname}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduceMotion ? { duration: 0 } : springGentle}
          >
            <Outlet />
          </motion.div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
