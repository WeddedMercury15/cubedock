import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  Link,
  Outlet,
  useParams,
  useRouterState,
} from "@tanstack/react-router"
import {
  ActivityIcon,
  ArchiveIcon,
  BotIcon,
  CalendarClockIcon,
  ChevronLeftIcon,
  CopyIcon,
  DatabaseIcon,
  FileIcon,
  LayoutDashboardIcon,
  LineChartIcon,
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
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { useServer } from "@/hooks/use-server"
import { useI18n } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import type { PowerAction } from "@/lib/api/types"

export function ServerLayout() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const query = useServer(uuid)
  const queryClient = useQueryClient()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const [copied, setCopied] = useState(false)

  const power = useMutation({
    mutationFn: (action: PowerAction) => serversApi.power(uuid, action),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["server", uuid] }),
  })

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
    },
    {
      to: `/server/${uuid}/console`,
      label: t("common.console"),
      icon: TerminalIcon,
      active: pathname.startsWith(`/server/${uuid}/console`),
    },
    {
      to: `/server/${uuid}/ai`,
      label: t("server.ai.title"),
      icon: BotIcon,
      active: pathname.startsWith(`/server/${uuid}/ai`),
    },
    {
      to: `/server/${uuid}/metrics`,
      label: t("server.metrics.title"),
      icon: LineChartIcon,
      active: pathname.startsWith(`/server/${uuid}/metrics`),
    },
    {
      to: `/server/${uuid}/files`,
      label: t("common.files"),
      icon: FileIcon,
      active: pathname.startsWith(`/server/${uuid}/files`),
    },
    {
      to: `/server/${uuid}/databases`,
      label: t("server.databases.title"),
      icon: DatabaseIcon,
      active: pathname.startsWith(`/server/${uuid}/databases`),
    },
    {
      to: `/server/${uuid}/players`,
      label: t("server.players.title"),
      icon: UsersIcon,
      active: pathname.startsWith(`/server/${uuid}/players`),
    },
    {
      to: `/server/${uuid}/plugins`,
      label: t("server.plugins.title"),
      icon: PuzzleIcon,
      active: pathname.startsWith(`/server/${uuid}/plugins`),
    },
    {
      to: `/server/${uuid}/backups`,
      label: t("server.backups.title"),
      icon: ArchiveIcon,
      active: pathname.startsWith(`/server/${uuid}/backups`),
    },
    {
      to: `/server/${uuid}/snapshots`,
      label: t("server.snapshots.title"),
      icon: HistoryIcon,
      active: pathname.startsWith(`/server/${uuid}/snapshots`),
    },
    {
      to: `/server/${uuid}/schedules`,
      label: t("server.schedules.title"),
      icon: CalendarClockIcon,
      active: pathname.startsWith(`/server/${uuid}/schedules`),
    },
    {
      to: `/server/${uuid}/activity`,
      label: t("server.activity.title"),
      icon: ActivityIcon,
      active: pathname.startsWith(`/server/${uuid}/activity`),
    },
    {
      to: `/server/${uuid}/settings`,
      label: t("server.settings.title"),
      icon: SettingsIcon,
      active: pathname.startsWith(`/server/${uuid}/settings`),
    },
    {
      to: `/server/${uuid}/subusers`,
      label: t("server.subusers.title"),
      icon: UsersIcon,
      active: pathname.startsWith(`/server/${uuid}/subusers`),
    },
    {
      to: `/server/${uuid}/startup`,
      label: t("server.startup.title"),
      icon: SlidersHorizontalIcon,
      active: pathname.startsWith(`/server/${uuid}/startup`),
    },
    {
      to: `/server/${uuid}/network`,
      label: t("server.network.title"),
      icon: NetworkIcon,
      active: pathname.startsWith(`/server/${uuid}/network`),
    },
  ]

  return (
    <SidebarProvider>
      <Sidebar variant="inset" collapsible="icon">
        <SidebarHeader className="gap-3">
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
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {items.map((item) => (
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
        </SidebarContent>
        <SidebarFooter className="group-data-[collapsible=icon]:hidden">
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
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
