import type { MessageKey } from "@/i18n"

export type DesktopAppGroup = "daily" | "data" | "ops"

export type DesktopApp = {
  id: string
  kind: "server" | "system"
  /** Server tab path segment; empty string means the server overview. */
  path?: string
  labelKey: MessageKey
  icon: string
  group: DesktopAppGroup
  defaultWidth: number
  defaultHeight: number
  minWidth: number
  minHeight: number
  showOnDesktop?: boolean
  showInStartMenu?: boolean
  showInTaskbar?: boolean
  canMinimize?: boolean
  canMaximize?: boolean
  resizable?: boolean
  persistWindow?: boolean
  legacyControls?: boolean
  forceLight?: boolean
}

const ICONS = "/assets/desktop/apps"

export const SYSTEM_APPS: DesktopApp[] = [
  {
    id: "system-settings",
    kind: "system",
    labelKey: "desktop.apps.settings",
    icon: "/assets/desktop/settings.png",
    group: "daily",
    defaultWidth: 1050,
    defaultHeight: 720,
    minWidth: 720,
    minHeight: 520,
    showOnDesktop: false,
    persistWindow: true,
  },
  {
    id: "task-manager",
    kind: "system",
    labelKey: "desktop.apps.taskManager",
    icon: "/assets/desktop/task-manager.png",
    group: "daily",
    defaultWidth: 980,
    defaultHeight: 680,
    minWidth: 760,
    minHeight: 520,
    showOnDesktop: false,
    persistWindow: true,
  },
  {
    id: "run",
    kind: "system",
    labelKey: "desktop.apps.run",
    icon: "/assets/desktop/run.png",
    group: "daily",
    defaultWidth: 424,
    defaultHeight: 232,
    minWidth: 424,
    minHeight: 232,
    showOnDesktop: false,
    showInStartMenu: false,
    showInTaskbar: false,
    canMinimize: false,
    canMaximize: false,
    resizable: false,
    persistWindow: false,
    legacyControls: true,
    forceLight: true,
  },
]

export const SERVER_APPS: DesktopApp[] = [
  {
    id: "overview",
    kind: "server",
    path: "",
    labelKey: "common.overview",
    icon: `${ICONS}/overview.svg`,
    group: "daily",
    defaultWidth: 1080,
    defaultHeight: 720,
    minWidth: 640,
    minHeight: 460,
  },
  {
    id: "console",
    kind: "server",
    path: "console",
    labelKey: "server.tabs.console",
    icon: `${ICONS}/console.svg`,
    group: "daily",
    defaultWidth: 960,
    defaultHeight: 660,
    minWidth: 640,
    minHeight: 480,
  },
  {
    id: "files",
    kind: "server",
    path: "files",
    labelKey: "server.tabs.files",
    icon: `${ICONS}/files.svg`,
    group: "daily",
    defaultWidth: 1080,
    defaultHeight: 700,
    minWidth: 720,
    minHeight: 520,
  },
  {
    id: "ai",
    kind: "server",
    path: "ai",
    labelKey: "server.tabs.ai",
    icon: `${ICONS}/ai.svg`,
    group: "daily",
    defaultWidth: 960,
    defaultHeight: 680,
    minWidth: 640,
    minHeight: 480,
  },
  {
    id: "plugins",
    kind: "server",
    path: "plugins",
    labelKey: "server.tabs.plugins",
    icon: `${ICONS}/plugins.svg`,
    group: "daily",
    defaultWidth: 1000,
    defaultHeight: 700,
    minWidth: 680,
    minHeight: 500,
  },
  {
    id: "mgmt-panels",
    kind: "server",
    path: "mgmt-panels",
    labelKey: "server.tabs.mgmtPanels",
    icon: `${ICONS}/mgmt-panels.svg`,
    group: "daily",
    defaultWidth: 1000,
    defaultHeight: 700,
    minWidth: 680,
    minHeight: 500,
  },
  {
    id: "backups",
    kind: "server",
    path: "backups",
    labelKey: "server.tabs.backups",
    icon: `${ICONS}/backups.svg`,
    group: "daily",
    defaultWidth: 980,
    defaultHeight: 690,
    minWidth: 620,
    minHeight: 460,
  },
  {
    id: "settings",
    kind: "server",
    path: "settings",
    labelKey: "server.tabs.settings",
    icon: `${ICONS}/settings.svg`,
    group: "daily",
    defaultWidth: 900,
    defaultHeight: 660,
    minWidth: 620,
    minHeight: 460,
  },
  {
    id: "databases",
    kind: "server",
    path: "databases",
    labelKey: "server.tabs.databases",
    icon: `${ICONS}/databases.svg`,
    group: "data",
    defaultWidth: 980,
    defaultHeight: 680,
    minWidth: 640,
    minHeight: 460,
  },
  {
    id: "snapshots",
    kind: "server",
    path: "snapshots",
    labelKey: "server.tabs.snapshots",
    icon: `${ICONS}/snapshots.svg`,
    group: "data",
    defaultWidth: 980,
    defaultHeight: 680,
    minWidth: 640,
    minHeight: 460,
  },
  {
    id: "metrics",
    kind: "server",
    path: "metrics",
    labelKey: "server.tabs.metrics",
    icon: `${ICONS}/metrics.svg`,
    group: "ops",
    defaultWidth: 1040,
    defaultHeight: 720,
    minWidth: 620,
    minHeight: 460,
  },
  {
    id: "network",
    kind: "server",
    path: "network",
    labelKey: "server.tabs.network",
    icon: `${ICONS}/network.svg`,
    group: "ops",
    defaultWidth: 980,
    defaultHeight: 680,
    minWidth: 620,
    minHeight: 460,
  },
  {
    id: "schedules",
    kind: "server",
    path: "schedules",
    labelKey: "server.tabs.schedules",
    icon: `${ICONS}/schedules.svg`,
    group: "ops",
    defaultWidth: 980,
    defaultHeight: 680,
    minWidth: 620,
    minHeight: 460,
  },
  {
    id: "startup",
    kind: "server",
    path: "startup",
    labelKey: "server.tabs.startup",
    icon: `${ICONS}/startup.svg`,
    group: "ops",
    defaultWidth: 900,
    defaultHeight: 660,
    minWidth: 620,
    minHeight: 460,
  },
  {
    id: "subusers",
    kind: "server",
    path: "subusers",
    labelKey: "server.tabs.subusers",
    icon: `${ICONS}/subusers.svg`,
    group: "ops",
    defaultWidth: 900,
    defaultHeight: 660,
    minWidth: 620,
    minHeight: 460,
  },
  {
    id: "activity",
    kind: "server",
    path: "activity",
    labelKey: "server.tabs.activity",
    icon: `${ICONS}/activity.svg`,
    group: "ops",
    defaultWidth: 980,
    defaultHeight: 680,
    minWidth: 620,
    minHeight: 460,
  },
]

export const DESKTOP_APPS: DesktopApp[] = [...SERVER_APPS, ...SYSTEM_APPS]

export const DEFAULT_PINNED = ["overview", "console", "files", "system-settings"]

export const DESKTOP_APP_IDS = DESKTOP_APPS.map((app) => app.id)

export function appById(id: string) {
  return DESKTOP_APPS.find((app) => app.id === id) ?? null
}

export function appUrl(uuid: string, app: DesktopApp) {
  const base = `/servers/${uuid}`
  return app.path ? `${base}/${app.path}` : base
}
