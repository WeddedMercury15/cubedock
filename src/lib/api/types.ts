export type Announcement = {
  id: string
  title: string
  body: string
  pinned: boolean
  priority: number
  createdAt: string
}

export type SiteInfo = {
  panelName: string
  announcements: Announcement[]
  dataRetentionDays: number
}

export type StatusLevel =
  | "operational"
  | "degraded"
  | "outage"
  | "maintenance"
  | string

export type PublicStatus = {
  overall: StatusLevel
  generatedAt: string
  regions: { name: string; status: StatusLevel }[]
  components: {
    name: string
    label: string
    status: StatusLevel
    detail?: string
    probedAt?: string
  }[]
  incidents: {
    id?: string
    title?: string
    status?: string
    body?: string
    createdAt?: string
  }[]
}

export type CatalogGame = {
  id: string
  slug: string
  name: string
  description: string
  iconUrl: string
  templateCount: number
  primaryTemplateId: string
  primaryTemplateSlug: string
  status: string
  recommendedPlayers: string
  useCases: string[]
}

export type CatalogPlan = {
  id: string
  slug: string
  name: string
  description: string
  memoryMb: number
  diskMb: number
  cpuPercent: number
  bandwidthMbps: number
  priceMonthly: string
  aiTokenQuota: number
  recommendedPlayers: string
  useCases: string[]
  badge: string
  isRecommended: boolean
  comingSoon: boolean
  cpuTier?: {
    slug: string
    name: string
    vendor?: string
    cpuModels?: string[]
    performanceClass?: number
  }
}

export type CatalogTemplate = {
  id: string
  slug: string
  name: string
  description?: string
  gameType?: string
  gameTypeSlug?: string
  gameTypeName?: string
  interactionMode?: string
  defaultMemoryMb?: number
  defaultDiskMb?: number
}

export type Catalog = {
  games: CatalogGame[]
  templates: CatalogTemplate[]
  plans: CatalogPlan[]
  defaultGameSlug?: string
  defaultTemplateSlug?: string
  recommendedPlanSlug?: string
}

export type PublicJoinInfo = {
  serverName?: string
  gameSlug?: string
  gameName?: string
  gameVersion?: string
  templateName?: string
  address?: string
  status?: string
  connectivity?: {
    status?: string
    reachable?: boolean
    latencyMs?: number
    playersOnline?: number | null
    version?: string
    error?: string
  }
}

export type ConsoleShare = {
  content?: string
  lineCount?: number
  expiresAt?: string
  createdAt?: string
  serverName?: string
}

export type HelpArticleSummary = {
  id: string
  slug: string
  language: string
  category: string
  title: string
  sortOrder: number
  isPublished: boolean
  updatedAt: string
}

export type HelpArticle = HelpArticleSummary & {
  body: string
}

export type AuthTokens = {
  access: string
  refresh?: string
}

export type User = {
  id: string
  username: string
  phone?: string
  avatarUrl?: string
  hasAvatar?: boolean
  isAdmin?: boolean
  isSuperuser?: boolean
  canChangeUsername?: boolean
  usernameChangeAvailableAt?: string
  canChangePhone?: boolean
  phoneChangeAvailableAt?: string
  language?: string
  dateJoined?: string
  balance?: string | number
  currency?: string
  createdAt?: string
}

export type Notification = {
  id: string
  title?: string
  message?: string
  body?: string
  severity?: string
  type?: string
  isRead?: boolean
  readAt?: string
  createdAt?: string
  server?: string
  serverName?: string
  serverShortId?: string
  targetUrl?: string
}

export type NotificationListResponse = {
  results: Notification[]
  count: number
  limit?: number
  offset?: number
}

export type Wallet = {
  balance?: string | number
  promoBalance?: string | number
  rechargedTotal?: string | number
  currency?: string
}

export type Subscription = {
  id: string
  status: string
  planName?: string
  plan?: {
    name?: string
    priceMonthly?: string | number
  }
  serverName?: string
  currentPeriodStart?: string
  currentPeriodEnd?: string
  autoRenew?: boolean
  cancelledAt?: string
}

export type SubscriptionListResponse = {
  results: Subscription[]
  count: number
  limit?: number
  offset?: number
}

export type Invoice = {
  id: string
  status: string
  planName?: string
  serverName?: string
  amount?: string | number
  currency?: string
  dueAt?: string
  paidAt?: string
  createdAt?: string
}

export type InvoiceListResponse = {
  results: Invoice[]
  count: number
  limit?: number
  offset?: number
}

export type TemplateVariable = {
  key: string
  userEditable?: boolean
  defaultValue?: string | number | boolean
  description?: string
}

export type ClientTemplate = {
  id: string
  name: string
  description?: string
  variables?: TemplateVariable[]
}

export type ClientTemplateListResponse = {
  results: ClientTemplate[]
  count?: number
  limit?: number
  offset?: number
}

export type ReinstallPayload = {
  templateId?: string
  variables?: Record<string, string>
  preserveFiles: boolean
  startAfterInstall: boolean
  reason?: string
}

export type PluginCatalogItem = {
  id: string
  slug: string
  source: string
  name?: string
  nameZh?: string
  description?: string
  descriptionZh?: string
  iconUrl?: string
  version?: string
  supportedVersions?: string[]
  compatibility?: string
  projectUrl?: string
  itemType?: string
  gameTypeSlug?: string
}

export type PluginCatalogResponse = {
  results: PluginCatalogItem[]
  count: number
  limit?: number
  offset?: number
  totals?: Record<string, number>
}

export type PluginInstall = {
  id: string
  pluginName?: string
  name?: string
  slug?: string
  source?: string
  installedVersion?: string
  version?: string
  status?: string
  iconUrl?: string
}

export type PluginInstallListResponse = {
  results: PluginInstall[]
  count: number
  limit?: number
  offset?: number
}

export type PluginUpdatesResponse = {
  updates?: {
    pluginInstallId: string
    latestVersion?: string
  }[]
}

export type ServerStatus =
  | "running"
  | "stopped"
  | "starting"
  | "stopping"
  | "suspended"
  | "installing"
  | "error"
  | string

export type ServerSummary = {
  uuid: string
  name: string
  status: ServerStatus
  game?: string
  templateName?: string
  planName?: string
  memoryMb?: number
  diskMb?: number
  cpuPercent?: number
  address?: string
  primaryAddress?: string
  subscriptionSummary?: {
    expiresAt?: string
    planName?: string
  }
  taskHealth?: {
    failedCount?: number
    inProgressCount?: number
  }
  owner?: {
    id: string
    username: string
  }
  createdAt?: string
}

export type ServerDetail = ServerSummary & {
  node?: {
    id?: string
    name?: string
  }
  variables?: Record<string, string>
  startup?: string
  template?: string
  gameSlug?: string
}

export type ServerListResponse = {
  results: ServerSummary[]
  count: number
  limit?: number
  offset?: number
  totals?: Record<string, number>
  facets?: {
    statuses?: unknown[]
    games?: unknown[]
  }
}

export type ConsoleToken = {
  token: string
  expiresAt?: string
  url?: string
  permissions?: string[]
  suspendedReadonly?: boolean
  ttlSeconds?: number
  serverId?: string
  agentBaseUrl?: string
  wsUrl?: string
  consoleWsUrl?: string
  statsWsUrl?: string
  vncWsUrl?: string
}

export type CreateServerPayload = {
  name: string
  templateId: string
  planId?: string
  memoryMb?: number
  diskMb?: number
  cpuPercent?: number
  variables?: Record<string, string>
}

export type CreateServerResult = {
  uuid?: string
  server?: {
    uuid?: string
  }
  orderId?: string
  id?: string
  requiresCheckout?: boolean
}

export type ServerOrder = {
  id: string
  status?: string
  amount?: string | number
  total?: string | number
  price?: string | number
  currency?: string
  name?: string
  serverName?: string
  planName?: string
  templateName?: string
  game?: string
  createdAt?: string
  server?: {
    uuid?: string
  }
  serverUuid?: string
}

export type PowerAction = "start" | "stop" | "restart" | "kill"

export type MetricPoint = {
  t: string
  cpuPercent: number
  cpuPercentMax?: number
  memoryBytes: number
  memoryBytesMax?: number
  diskUsedBytes: number
  rxBytes: number
  txBytes: number
  rxRateBps: number
  txRateBps: number
  rxRateMaxBps?: number
  txRateMaxBps?: number
  blkReadRateBps?: number
  blkWriteRateBps?: number
  blkReadRateMaxBps?: number
  blkWriteRateMaxBps?: number
}

export type ServerMetrics = {
  points: MetricPoint[]
  resolution?: string
  intervalSeconds?: number
  totals?: {
    rxBytes?: number
    txBytes?: number
  }
}

export type Backup = {
  id: string
  name: string
  status: string
  createdAt?: string
  completedAt?: string
  sizeBytes?: number
  isLocked?: boolean
}

export type BackupListResponse = {
  results: Backup[]
  count: number
  limit?: number
  offset?: number
  totals?: Record<string, number>
  facets?: {
    statuses?: {
      key?: string
      count?: number
    }[]
  }
}

export type ActivityLog = {
  id: string
  action?: string
  event?: string
  actorLabel?: string
  username?: string
  user?: string
  actorType?: string
  ip?: string
  createdAt?: string
  timestamp?: string
  metadata?: Record<string, unknown>
  resultSummary?: string
  error?: string
  success?: boolean
  supportId?: string
  friendlyMeta?: { key?: string; value?: unknown }[]
}

export type ActivityListResponse = {
  results: ActivityLog[]
  count: number
  limit?: number
  offset?: number
}

export type Subuser = {
  id: string
  username: string
  permissions: string[]
  createdAt?: string
}

export type SubuserListResponse = {
  results: Subuser[]
  count: number
  limit?: number
  offset?: number
}

export type ServerVariable = {
  id: string
  key: string
  value: string
  isManaged?: boolean
  isTemplateVariable?: boolean
  templateVariable?: {
    userEditable?: boolean
    label?: string
    description?: string
  }
  createdAt?: string
  updatedAt?: string
}

export type VariablesResponse =
  | ServerVariable[]
  | {
      variables?: ServerVariable[]
    }

export type RestartPolicy = {
  crashAutoRestart: boolean
  minIntervalSeconds: number
  maxRestartsPerHour: number
}

export type NetworkAllocation = {
  id: string
  ip: string
  displayHost?: string
  port: number
  purpose?: string
  protocol?: string
  createdAt?: string
}

export type NetworkListResponse = {
  results: NetworkAllocation[]
  count: number
  limit?: number
  offset?: number
  totals?: Record<string, number>
  facets?: {
    purposes?: unknown[]
  }
  pinned?: {
    primary?: NetworkAllocation
  }
  pool?: Record<string, unknown> | null
  reachability?: Record<string, unknown> | null
}

export type Snapshot = {
  id: string
  status: string
  createdAt: string
  sizeBytes?: number
}

export type SnapshotListResponse = {
  results: Snapshot[]
  count: number
  limit?: number
  offset?: number
}
