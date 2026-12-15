import { useEffect, useRef } from "react"
import { motion, useReducedMotion } from "motion/react"
import { Link, Outlet, useRouterState } from "@tanstack/react-router"
import {
  BellIcon,
  HeadsetIcon,
  ReceiptIcon,
  ServerIcon,
  UserIcon,
} from "lucide-react"

import { AnnouncementBell } from "@/components/announcement-bell"
import { NotificationBell } from "@/components/notification-bell"
import { UserMenu } from "@/components/user-menu"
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
import { enterMotion } from "@/lib/motion"
import { useAuthStore } from "@/stores/auth"

export function AppLayout() {
  const { t } = useI18n()
  const { panelName } = useSite()
  const session = useAuthStore((state) => state.session)
  const user = useAuthStore((state) => state.user)
  const loadUser = useAuthStore((state) => state.loadUser)
  const bootstrapped = useRef(false)
  const reduceMotion = useReducedMotion()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })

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
  ]

  return (
    <SidebarProvider>
      <Sidebar variant="sidebar" collapsible="icon">
        <SidebarHeader>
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
            <UserMenu />
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6">
          <motion.div key={pathname} {...enterMotion(Boolean(reduceMotion))}>
            <Outlet />
          </motion.div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
