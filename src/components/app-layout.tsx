import { useEffect, useRef } from "react"
import { Link, Outlet, useRouterState } from "@tanstack/react-router"
import {
  BellIcon,
  LayoutDashboardIcon,
  LifeBuoyIcon,
  MonitorIcon,
  ReceiptIcon,
  ServerIcon,
  UserIcon,
} from "lucide-react"

import { LanguageSwitcher } from "@/components/language-switcher"
import { ThemeToggle } from "@/components/theme-toggle"
import { UserMenu } from "@/components/user-menu"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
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
import { useSite } from "@/hooks/use-site"
import { useI18n } from "@/i18n"
import { useAuthStore } from "@/stores/auth"

export function AppLayout() {
  const { t } = useI18n()
  const { panelName } = useSite()
  const session = useAuthStore((state) => state.session)
  const user = useAuthStore((state) => state.user)
  const loadUser = useAuthStore((state) => state.loadUser)
  const bootstrapped = useRef(false)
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
    { to: "/help", label: t("common.help"), icon: LifeBuoyIcon },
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
                  className="size-7 rounded-lg ring-1 ring-border"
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
        <SidebarFooter>
          <div className="flex items-center gap-2 rounded-lg border p-2 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
            <span className="size-1.5 rounded-full bg-primary" />
            {t("common.appName")} · v0.1
          </div>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3 md:px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-5" />
          <span className="truncate text-sm font-medium">{title}</span>
          <div className="ml-auto flex items-center gap-1">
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
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
