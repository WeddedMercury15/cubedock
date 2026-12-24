import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { Outlet } from "@tanstack/react-router"

import { AnnouncementBell } from "@/components/announcement-bell"
import { NotificationBell } from "@/components/notification-bell"
import { UserMenu } from "@/components/user-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { useSite } from "@/hooks/use-site"
import { useI18n } from "@/i18n"
import { useAuthStore } from "@/stores/auth"

export const CONSOLE_SHELL_OWNER = Symbol("console-shell")
export const SERVER_SHELL_OWNER = Symbol("server-shell")

const EMPTY_SLOTS: ConsoleShellSlotsInput = {}

type ConsoleShellSlotsInput = {
  sidebarHeader?: ReactNode
  sidebarContent?: ReactNode
  sidebarFooter?: ReactNode
  header?: ReactNode
  headerActions?: ReactNode
}

type ConsoleShellRegistration = ConsoleShellSlotsInput & {
  owner: symbol
}

type ConsoleShellContextValue = ConsoleShellSlotsInput & {
  mode: "console" | "server"
  register: (registration: ConsoleShellRegistration) => void
}

const ConsoleShellContext = createContext<ConsoleShellContextValue | null>(null)

function readSidebarStateCookie() {
  if (typeof document === "undefined") return true
  const match = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith("sidebar_state="))
  return match?.slice("sidebar_state=".length) !== "false"
}

/** Shared persistent shell for both console and server sidebars. */
export function ConsoleShell() {
  const { t } = useI18n()
  const { panelName } = useSite()
  const reduceMotion = useReducedMotion()
  const [registration, setRegistration] =
    useState<ConsoleShellRegistration | null>(null)
  const session = useAuthStore((state) => state.session)
  const loadUser = useAuthStore((state) => state.loadUser)
  const loadedFor = useRef<string | null>(null)

  useEffect(() => {
    if (!session) {
      loadedFor.current = null
      return
    }
    if (loadedFor.current === session.accessToken || useAuthStore.getState().user) {
      return
    }
    loadedFor.current = session.accessToken
    void loadUser()
  }, [session, loadUser])

  const register = useMemo(
    () => (next: ConsoleShellRegistration) => setRegistration(next),
    []
  )
  const slots = registration ?? EMPTY_SLOTS
  const mode: "console" | "server" =
    registration?.owner === SERVER_SHELL_OWNER ? "server" : "console"
  const shellValue = useMemo<ConsoleShellContextValue>(
    () => ({ ...slots, mode, register }),
    [slots, mode, register]
  )
  // Keep slot registration deterministic across renders: each layout instance
  // registers once, and switching routes also changes the AnimatePresence key.
  const slotKey = mode
  const transition = reduceMotion ? { duration: 0 } : { duration: 0.14 }
  const panelVariants = {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
  }
  const subtitleVariants = reduceMotion
    ? { initial: { opacity: 1 }, animate: { opacity: 1 }, exit: { opacity: 1 } }
    : panelVariants

  return (
    <ConsoleShellContext.Provider value={shellValue}>
      <SidebarProvider defaultOpen={readSidebarStateCookie()}>
        <Sidebar variant="sidebar" collapsible="icon">
          <SidebarHeader className="gap-3">
            <div className="w-full">
              <a href="/" className="flex items-center gap-2 rounded-md">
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
                  <span className="relative block h-4 overflow-hidden text-xs text-muted-foreground">
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={slotKey}
                        className="absolute inset-0 truncate"
                        variants={subtitleVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        transition={transition}
                      >
                        {mode === "server" ? t("common.servers") : t("nav.console")}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                </div>
              </a>
            </div>
            <div className="flex min-w-0 flex-col gap-3">{slots.sidebarHeader}</div>
          </SidebarHeader>
          <SidebarContent>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={slotKey}
                variants={panelVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={transition}
                className="flex w-full flex-col"
              >
                {slots.sidebarContent}
              </motion.div>
            </AnimatePresence>
          </SidebarContent>
          {slots.sidebarFooter && (
            <>
              <SidebarSeparator />
              <SidebarFooter>
                <div className="flex w-full flex-col gap-2">{slots.sidebarFooter}</div>
              </SidebarFooter>
            </>
          )}
        </Sidebar>
        <SidebarInset>
          <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-3 backdrop-blur md:px-4">
            <SidebarTrigger />
            <div className="flex min-w-0 flex-1 items-center gap-2">{slots.header}</div>
            <div className="ml-auto flex items-center gap-1.5">
              <AnnouncementBell />
              <NotificationBell />
              <UserMenu />
              {slots.headerActions}
            </div>
          </header>
          <Outlet />
        </SidebarInset>
      </SidebarProvider>
    </ConsoleShellContext.Provider>
  )
}

export function useConsoleShell() {
  const context = useContext(ConsoleShellContext)
  if (!context) {
    throw new Error("useConsoleShell must be used within ConsoleShell")
  }
  return context
}

/** Registers a layout's sidebar and header slots into the persistent shell. */
export function ConsoleShellSlots({
  owner = CONSOLE_SHELL_OWNER,
  sidebarHeader,
  sidebarContent,
  sidebarFooter,
  header,
  headerActions,
}: ConsoleShellSlotsInput & { owner?: symbol }) {
  const { register } = useConsoleShell()

  useLayoutEffect(() => {
    register({
      owner,
      sidebarHeader,
      sidebarContent,
      sidebarFooter,
      header,
      headerActions,
    })
  }, [
    register,
    owner,
    sidebarHeader,
    sidebarContent,
    sidebarFooter,
    header,
    headerActions,
  ])

  return null
}
