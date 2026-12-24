import { QueryClient } from "@tanstack/react-query"
import {
  Outlet,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  redirect,
} from "@tanstack/react-router"
import { z } from "zod"

import { AppLayout } from "@/components/app-layout"
import { AuthLayout } from "@/components/auth-layout"
import { ConsoleShell } from "@/components/console-shell"
import { PublicLayout } from "@/components/public-layout"
import { ServerLayout } from "@/components/server-layout"
import { AccountPage } from "@/pages/app/account"
import { AccountBillingPage } from "@/pages/app/billing"
import { AccountNotificationsPage } from "@/pages/app/notifications"
import { CheckoutPage } from "@/pages/app/checkout"
import { CreateServerPage } from "@/pages/app/create-server"
import { PaymentReturnPage } from "@/pages/app/payment-return"
import { ServersPage } from "@/pages/app/servers"
import { SupportPage } from "@/pages/app/support"
import { ForgotPasswordPage } from "@/pages/auth/forgot-password"
import { LoginPage } from "@/pages/auth/login"
import { NetdiskOAuthReturnPage } from "@/pages/auth/netdisk-oauth-return"
import { OAuthCallbackPage } from "@/pages/auth/oauth-callback"
import { RegisterPage } from "@/pages/auth/register"
import { NotFoundPage } from "@/pages/not-found"
import { DesktopPage } from "@/pages/desktop"
import { ConsoleSharePage } from "@/pages/public/console-share"
import { GamesPage } from "@/pages/public/games"
import { HelpArticlePage } from "@/pages/public/help-article"
import { HelpPage } from "@/pages/public/help"
import { HomePage } from "@/pages/public/home"
import { JoinPage } from "@/pages/public/join"
import { LegalPage } from "@/pages/public/legal"
import { PricingPage } from "@/pages/public/pricing"
import { StatusPage } from "@/pages/public/status"
import { ServerActivityPage } from "@/pages/server/activity"
import { ServerAiPage } from "@/pages/server/ai"
import { ServerBackupsPage } from "@/pages/server/backups"
import { ServerConsolePage } from "@/pages/server/console"
import { ServerDatabasesPage } from "@/pages/server/databases"
import { ServerDesktopPage } from "@/pages/server/desktop"
import { ServerFileEditRedirectPage } from "@/pages/server/file-edit"
import { ServerFilesPage } from "@/pages/server/files"
import { ServerMetricsPage } from "@/pages/server/metrics"
import { ServerMgmtPanelsPage } from "@/pages/server/mgmt-panels"
import { ServerNetworkPage } from "@/pages/server/network"
import { ServerOverviewPage } from "@/pages/server/overview"
import { ServerPluginsPage } from "@/pages/server/plugins"
import { ServerReinstallPage } from "@/pages/server/reinstall"
import { ServerSchedulesPage } from "@/pages/server/schedules"
import { ServerSettingsPage } from "@/pages/server/settings"
import { ServerSnapshotsPage } from "@/pages/server/snapshots"
import { ServerStartupPage } from "@/pages/server/startup"
import { ServerSubusersPage } from "@/pages/server/subusers"
import { useAuthStore } from "@/stores/auth"

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
})

type RouterContext = {
  queryClient: QueryClient
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: () => <Outlet />,
  notFoundComponent: NotFoundPage,
})

const consoleShellRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "console-shell",
  component: ConsoleShell,
})

function requireAuth() {
  if (!useAuthStore.getState().session) {
    throw redirect({
      to: "/login",
      search: { redirect: window.location.pathname + window.location.search },
    })
  }
}

const publicLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "public",
  component: PublicLayout,
})

const homeRoute = createRoute({
  getParentRoute: () => publicLayoutRoute,
  path: "/",
  component: HomePage,
})

const gamesRoute = createRoute({
  getParentRoute: () => publicLayoutRoute,
  path: "/game-list",
  component: GamesPage,
})

const pricingRoute = createRoute({
  getParentRoute: () => publicLayoutRoute,
  path: "/pricing",
  component: PricingPage,
})

const buyRoute = createRoute({
  getParentRoute: () => publicLayoutRoute,
  path: "/buy",
  beforeLoad: () => {
    throw redirect({ to: "/pricing" })
  },
})

const helpRoute = createRoute({
  getParentRoute: () => publicLayoutRoute,
  path: "/help",
  component: HelpPage,
})

const helpArticleRoute = createRoute({
  getParentRoute: () => publicLayoutRoute,
  path: "/help/$slug",
  component: HelpArticlePage,
})

const statusRoute = createRoute({
  getParentRoute: () => publicLayoutRoute,
  path: "/status",
  component: StatusPage,
})

const legalRoute = createRoute({
  getParentRoute: () => publicLayoutRoute,
  path: "/legal/$slug",
  beforeLoad: ({ params }) => {
    const aliases: Record<string, string> = {
      refund: "refund-policy",
      terms: "terms-of-service",
      privacy: "privacy-policy",
    }
    const alias = aliases[params.slug]
    if (alias) {
      throw redirect({
        to: "/legal/$slug",
        params: { slug: alias },
        replace: true,
      })
    }
  },
  component: LegalPage,
})

const joinRoute = createRoute({
  getParentRoute: () => publicLayoutRoute,
  path: "/join/$token",
  component: JoinPage,
})

const consoleShareRoute = createRoute({
  getParentRoute: () => publicLayoutRoute,
  path: "/console-share/$token",
  component: ConsoleSharePage,
})

const authLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "auth",
  component: AuthLayout,
})

const loginRoute = createRoute({
  getParentRoute: () => authLayoutRoute,
  path: "/login",
  validateSearch: z.object({ redirect: z.string().optional() }),
  component: LoginPage,
})

const registerRoute = createRoute({
  getParentRoute: () => authLayoutRoute,
  path: "/register",
  component: RegisterPage,
})

const forgotPasswordRoute = createRoute({
  getParentRoute: () => authLayoutRoute,
  path: "/forgot-password",
  component: ForgotPasswordPage,
})

const oauthCallbackRoute = createRoute({
  getParentRoute: () => authLayoutRoute,
  path: "/oauth/$provider/callback",
  component: OAuthCallbackPage,
})

const netdiskOAuthReturnRoute = createRoute({
  getParentRoute: () => authLayoutRoute,
  path: "/netdisk/oauth/$provider",
  component: NetdiskOAuthReturnPage,
})

const appLayoutRoute = createRoute({
  getParentRoute: () => consoleShellRoute,
  id: "app",
  component: AppLayout,
  beforeLoad: requireAuth,
})

const serversRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/servers",
  component: ServersPage,
})

const createServerRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/servers/new",
  validateSearch: z.object({
    plan: z.string().optional(),
    game: z.string().optional(),
  }),
  component: CreateServerPage,
})

const accountRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/account",
  component: AccountPage,
})

const accountNotificationsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/account/notifications",
  component: AccountNotificationsPage,
})

const accountBillingRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/account/billing",
  component: AccountBillingPage,
})

const checkoutRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/checkout/$orderId",
  component: CheckoutPage,
})

const supportRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/support",
  component: SupportPage,
})

const paymentReturnRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/payments/return",
  component: PaymentReturnPage,
})

const serverLayoutRoute = createRoute({
  getParentRoute: () => consoleShellRoute,
  path: "/servers/$uuid",
  component: ServerLayout,
  beforeLoad: requireAuth,
})

const desktopRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/desktop",
  component: DesktopPage,
  beforeLoad: requireAuth,
})

const serverDesktopRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/servers/$uuid/desktop",
  component: ServerDesktopPage,
  beforeLoad: requireAuth,
})

const serverIndexRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/",
  component: ServerOverviewPage,
})

const serverConsoleRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/console",
  component: ServerConsolePage,
})

const serverFilesRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/files",
  validateSearch: z.object({
    path: z.string().optional(),
    open: z.string().optional(),
  }),
  component: ServerFilesPage,
})

const serverFileEditRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/files/edit",
  validateSearch: z.object({ path: z.string().optional() }),
  component: ServerFileEditRedirectPage,
})

const serverMgmtPanelsRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/mgmt-panels/{-$panelId}",
  component: ServerMgmtPanelsPage,
})

const serverMetricsRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/metrics",
  component: ServerMetricsPage,
})

const serverBackupsRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/backups",
  component: ServerBackupsPage,
})

const serverActivityRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/activity",
  component: ServerActivityPage,
})

const serverSettingsRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/settings",
  component: ServerSettingsPage,
})

const serverSubusersRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/subusers",
  component: ServerSubusersPage,
})

const serverStartupRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/startup",
  component: ServerStartupPage,
})

const serverNetworkRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/network",
  component: ServerNetworkPage,
})

const serverSnapshotsRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/snapshots",
  component: ServerSnapshotsPage,
})

const serverSchedulesRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/schedules",
  component: ServerSchedulesPage,
})

const serverReinstallRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/reinstall",
  component: ServerReinstallPage,
})

const serverDatabasesRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/databases",
  component: ServerDatabasesPage,
})

const serverPlayersRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/players",
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/servers/$uuid/mgmt-panels/{-$panelId}",
      params: { uuid: params.uuid, panelId: "minecraft-players" },
      replace: true,
    })
  },
})

const serverLegacyDstRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/dst",
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/servers/$uuid/mgmt-panels/{-$panelId}",
      params: { uuid: params.uuid, panelId: "dst-control" },
      replace: true,
    })
  },
})

const serverPluginsRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/plugins",
  component: ServerPluginsPage,
})

const serverAiRoute = createRoute({
  getParentRoute: () => serverLayoutRoute,
  path: "/ai",
  component: ServerAiPage,
})

const routeTree = rootRoute.addChildren([
  publicLayoutRoute.addChildren([
    homeRoute,
    gamesRoute,
    pricingRoute,
    buyRoute,
    helpRoute,
    helpArticleRoute,
    statusRoute,
    legalRoute,
    joinRoute,
    consoleShareRoute,
  ]),
  authLayoutRoute.addChildren([
    loginRoute,
    registerRoute,
    forgotPasswordRoute,
    oauthCallbackRoute,
    netdiskOAuthReturnRoute,
  ]),
  consoleShellRoute.addChildren([
    appLayoutRoute.addChildren([
      serversRoute,
      createServerRoute,
      accountRoute,
      accountNotificationsRoute,
      accountBillingRoute,
      checkoutRoute,
      supportRoute,
      paymentReturnRoute,
    ]),
    serverLayoutRoute.addChildren([
      serverIndexRoute,
      serverConsoleRoute,
      serverFilesRoute,
      serverFileEditRoute,
      serverMgmtPanelsRoute,
      serverMetricsRoute,
      serverBackupsRoute,
      serverActivityRoute,
      serverSettingsRoute,
      serverSubusersRoute,
      serverStartupRoute,
      serverNetworkRoute,
      serverSnapshotsRoute,
      serverSchedulesRoute,
      serverReinstallRoute,
      serverDatabasesRoute,
      serverPlayersRoute,
      serverLegacyDstRoute,
      serverPluginsRoute,
      serverAiRoute,
    ]),
  ]),
  desktopRoute,
  serverDesktopRoute,
])

export const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: "intent",
  scrollRestoration: true,
  defaultPendingMs: 0,
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
