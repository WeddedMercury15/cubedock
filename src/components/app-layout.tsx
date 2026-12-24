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

import { ConsoleShellSlots } from "@/components/console-shell"
import { Separator } from "@/components/ui/separator"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { useI18n } from "@/i18n"
import { enterMotion } from "@/lib/motion"
import { useAuthStore } from "@/stores/auth"

export function AppLayout() {
  const { t } = useI18n()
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
    <>
      <ConsoleShellSlots
        sidebarContent={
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
        }
        header={
          <>
          <Separator orientation="vertical" className="h-5" />
          <span className="truncate text-sm font-medium">{title}</span>
          </>
        }
      />
        <main className="flex-1 p-4 md:p-6">
          <motion.div key={pathname} {...enterMotion(Boolean(reduceMotion))}>
            <Outlet />
          </motion.div>
        </main>
    </>
  )
}
