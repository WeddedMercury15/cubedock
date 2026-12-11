import { useEffect, useRef, useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, Outlet, useRouterState } from "@tanstack/react-router"
import {
  BellIcon,
  HeadsetIcon,
  LayoutDashboardIcon,
  MegaphoneIcon,
  MonitorIcon,
  ReceiptIcon,
  ServerIcon,
  UserIcon,
} from "lucide-react"

import { LanguageSwitcher } from "@/components/language-switcher"
import { ThemeToggle } from "@/components/theme-toggle"
import { UserMenu } from "@/components/user-menu"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import {
  Sidebar,
  SidebarContent,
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
import { useSite } from "@/hooks/use-site"
import { useI18n } from "@/i18n"
import { accountApi } from "@/lib/api/account"
import { announcementsApi } from "@/lib/api/announcements"
import { formatDateTime } from "@/lib/format"
import { springGentle } from "@/lib/motion"
import { useAuthStore } from "@/stores/auth"

export function AppLayout() {
  const { t } = useI18n()
  const { panelName } = useSite()
  const session = useAuthStore((state) => state.session)
  const user = useAuthStore((state) => state.user)
  const loadUser = useAuthStore((state) => state.loadUser)
  const bootstrapped = useRef(false)
  const reduceMotion = useReducedMotion()
  const pathname = useRouterState({ select: (state) => state.location.pathname })

  useEffect(() => {
    if (session && !user && !bootstrapped.current) {
      bootstrapped.current = true
      void loadUser()
    }
  }, [session, user, loadUser])

  const title = pathname.startsWith("/account/notifications")
    ? t("account.notifications.title")
    : pathname.startsWith("/account/billing")
      ? t("account.billing.title")
      : pathname.startsWith("/account")
        ? t("account.title")
        : pathname.startsWith("/support")
          ? t("support.helpTab")
          : pathname.startsWith("/checkout")
            ? t("checkout.title")
            : pathname.startsWith("/servers/new")
            ? t("create.title")
            : t("servers.title")

  const items = [
    { to: "/servers", label: t("common.servers"), icon: ServerIcon },
    {
      to: "/account/notifications",
      label: t("account.notifications.title"),
      icon: BellIcon,
    },
    {
      to: "/account/billing",
      label: t("account.billing.title"),
      icon: ReceiptIcon,
    },
    { to: "/account", label: t("common.account"), icon: UserIcon },
    { to: "/support", label: t("support.helpTab"), icon: HeadsetIcon },
    { to: "/status", label: t("common.status"), icon: LayoutDashboardIcon },
  ]

  return (
    <SidebarProvider>
      <Sidebar variant="inset" collapsible="icon">
        <SidebarHeader>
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
                    {t("nav.console")}
                  </span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>{t("nav.console")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {items.map((item) => (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton
                      isActive={
                        item.to === "/account"
                          ? pathname === "/account"
                          : pathname.startsWith(item.to)
                      }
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
      </Sidebar>
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3 md:px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-5" />
          <span className="truncate text-sm font-medium">{title}</span>
          <div className="ml-auto flex items-center gap-1">
            <AnnouncementBell />
            <NotificationBell />
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("desktop.title")}
              render={<Link to="/desktop" />}
            >
              <MonitorIcon />
            </Button>
            <LanguageSwitcher />
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>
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

function AnnouncementBell() {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const announcements = useQuery({
    queryKey: ["account", "announcements"],
    queryFn: () => announcementsApi.list(),
    retry: false,
    refetchInterval: 120_000,
  })
  const markAll = useMutation({
    mutationFn: () => announcementsApi.markRead(),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["account", "announcements"] }),
  })
  const unread = announcements.data?.unreadCount ?? 0
  const rows = [...(announcements.data?.results ?? [])].sort(
    (a, b) =>
      Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
      (b.priority ?? 0) - (a.priority ?? 0)
  )

  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        className="relative"
        aria-label={t("announcements.title")}
        onClick={() => setOpen(true)}
      >
        <MegaphoneIcon />
        {unread > 0 && (
          <Badge className="absolute -top-1 -right-1 h-3.5 min-w-3.5 rounded-full px-[3px] text-[9px] leading-none ring-2 ring-background">
            {unread > 99 ? "99+" : unread}
          </Badge>
        )}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("announcements.title")}</DialogTitle>
            <DialogDescription>
              {t("announcements.unread")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex max-h-[65vh] flex-col gap-3 overflow-y-auto">
            {rows.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {t("announcements.empty")}
              </p>
            ) : (
              rows.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col gap-1 rounded-lg border p-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {item.pinned && (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                        {t("announcements.pinned")}
                      </span>
                    )}
                    <span className="text-sm font-medium">{item.title}</span>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {formatDateTime(item.createdAt)}
                    </span>
                  </div>
                  {item.body && (
                    <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                      {item.body}
                    </p>
                  )}
                </article>
              ))
            )}
          </div>
          {unread > 0 && (
            <div className="flex justify-end">
              <Button
                size="sm"
                variant="outline"
                disabled={markAll.isPending}
                onClick={() => markAll.mutate()}
              >
                {t("announcements.markAllRead")}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

function NotificationBell() {
  const { t } = useI18n()
  const summary = useQuery({
    queryKey: ["account", "notifications", "summary"],
    queryFn: accountApi.notificationsSummary,
    retry: false,
    refetchInterval: 60_000,
  })
  const count = summary.data?.unreadCount ?? summary.data?.unread ?? 0

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className="relative"
      aria-label={t("account.notifications.title")}
      render={<Link to="/account/notifications" />}
    >
      <BellIcon />
      {count > 0 && (
        <Badge
          variant="destructive"
          className="absolute -top-1 -right-1 h-3.5 min-w-3.5 rounded-full px-[3px] text-[9px] leading-none ring-2 ring-background"
        >
          {count > 99 ? "99+" : count}
        </Badge>
      )}
    </Button>
  )
}
