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
  "operational" | "degraded" | "outage" | "maintenance" | string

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

export type CreatePlanOption = {
  id: string
  slug?: string
  name?: string
  priceMonthly?: string | number
  priceQuarterly?: string | number
  priceYearly?: string | number
  promotion?: {
    label?: string
    endsAt?: string
    prices?: {
      monthly?: { promo?: string | number; list?: string | number }
      quarterly?: { promo?: string | number; list?: string | number }
      yearly?: { promo?: string | number; list?: string | number }
    }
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
  smsNotificationsEnabled?: boolean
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

export type WalletTransaction = {
  id: string
  type?: string
  amount?: string | number
  currency?: string
  balancePool?: string
  balanceType?: string
  balanceAfter?: string | number
  createdAt?: string
  description?: Record<string, unknown> | string
  metadata?: Record<string, unknown>
  relatedServer?: {
    id?: string
    name?: string
    exists?: boolean
  }
}

export type WalletDueInvoice = {
  id?: string
  serverName?: string
  periodStart?: string
  periodEnd?: string
  amount?: string | number
}

export type Wallet = {
  balance?: string | number
  promoBalance?: string | number
  rechargedTotal?: string | number
  currency?: string
  transactions?: WalletTransaction[]
  dueInvoices?: {
    items?: WalletDueInvoice[]
    count?: number
    totalAmount?: string | number
  }
}

export type RechargeOrder = {
  id: string
  amount?: string | number
  currency?: string
  status?: string
  paymentMethod?: string
  createdAt?: string
  paidAt?: string
  expiresAt?: string
  number?: string
}

export type RechargeOrderListResponse = {
  results: RechargeOrder[]
  count?: number
  limit?: number
  offset?: number
  totals?: {
    pending?: number
    paid?: number
    cancelled?: number
    pendingAmount?: string | number
    paidAmount?: string | number
  }
}

export type Subscription = {
  id: string
  status: string
  planName?: string
  plan?: {
    id?: string
    name?: string
    priceMonthly?: string | number
    memoryMb?: number
    diskMb?: number
    cpuPercent?: number
  }
  serverId?: string
  server?:
    | string
    | {
        id?: string
        uuid?: string
        name?: string
      }
  serverName?: string
  currentPeriodStart?: string
  currentPeriodEnd?: string
  autoRenew?: boolean
  cancelledAt?: string
  amountDue?: string | number
  ai_tokens?: number
  usage?: {
    ai_tokens?: number
    aiTokens?: number
    bandwidth_bytes?: number
    bandwidthBytes?: number
    cpu_seconds?: number
    cpuSeconds?: number
  }
  aiTokens?: number
  aiTokensUsed?: number
}

export type SubscriptionListResponse = {
  results: Subscription[]
  count: number
  limit?: number
  offset?: number
}

export type SwitchPlan = {
  id: string
  name?: string
  priceMonthly?: string | number
  memoryMb?: number
  diskMb?: number
  cpuPercent?: number
  bandwidthMbps?: number
  isActive?: boolean
  isRecommended?: boolean
  cpuTier?: {
    slug?: string
    name?: string
  }
}

export type AddonValues = {
  cpuCores?: number
  memoryGb?: number
  diskGb?: number
  bandwidthMbps?: number
}

export type AddonQuote = {
  addonsSupported?: boolean
  addons?: AddonValues
  limits?: AddonValues
  unitPrices?: {
    cpuCore?: number
    memoryGb?: number
    diskGb?: number
    bandwidthMbps?: number
  }
  addonMonthlyPrice?: string | number
  plan?: {
    name?: string
    priceMonthly?: string | number
    memoryMb?: number
    diskMb?: number
    cpuPercent?: number
    bandwidthMbps?: number
  }
}

export type PlanChangeResult = {
  crossTierUpgrade?: {
    queued?: boolean
    completed?: boolean
    targetPlanName?: string
  }
  planChange?: {
    upgradeInvoiceId?: string
    upgradeInvoiceAmount?: string | number
  }
}

export type AddonChangeResult = {
  pricing?: AddonQuote
  upgradeInvoiceId?: string
  upgradeInvoiceAmount?: string | number
  priceDelta?: string | number
}

export type RenewalOption = {
  months?: number
  cycle?: string
  label?: string
  price?: string | number
  totalPrice?: string | number
  monthlyEquivalent?: string | number
  priceMonthly?: string | number
  discountPercent?: number
  listPrice?: string | number
  planPromotion?: { label?: string }
  membershipDiscount?: { levelName?: string; discountPercent?: number }
}

export type Invoice = {
  id: string
  number?: string
  status: string
  planName?: string
  serverName?: string
  subscriptionId?: string
  serverId?: string
  amount?: string | number
  currency?: string
  dueAt?: string
  paidAt?: string
  createdAt?: string
  periodStart?: string
  periodEnd?: string
  items?: Array<{
    type?: string
    description?: string
    amount?: string | number
    quantity?: string | number
    unitPrice?: string | number
  }>
  notes?: string
}

export type InvoiceListResponse = {
  results: Invoice[]
  count: number
  limit?: number
  offset?: number
}

export type TemplateVariable = {
  key: string
  label?: string
  semanticHint?: string
  userEditable?: boolean
  defaultValue?: string | number | boolean
  description?: string
  type?: string
  options?: Array<{ label?: string; value?: string }>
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
  compatibilityCode?: string
  compatibilityParams?: Record<string, string | number>
  compatibilityReason?: string
  downloads?: number
  projectUrl?: string
  itemType?: string
  gameTypeSlug?: string
}

export type PluginDependencyPreview = {
  name?: string
  version?: string
  source?: string
  identifier?: string
  status?: string
}

export type PluginResolvePreview = {
  version?: string
  dependencies?: PluginDependencyPreview[]
}

export type PluginCatalogDetailResponse = PluginCatalogItem & {
  resolvePreview?: PluginResolvePreview
}

export type PluginCatalogResponse = {
  results: PluginCatalogItem[]
  count: number
  limit?: number
  offset?: number
  totals?: Record<string, number>
  serverContext?: {
    gameVersion?: string
    mcVersion?: string
    gameType?: string
    serverType?: string
    availableSources?: string[]
  }
}

export type PluginTranslationResponse = {
  enabled: boolean
  items: { id: string; text: string }[]
}

export type PluginActor = {
  kind?: string
  name?: string
}

export type PluginInstall = {
  id: string
  pluginName?: string
  name?: string
  slug?: string
  source?: string
  installedVersion?: string
  requestedVersion?: string
  version?: string
  status?: string
  iconUrl?: string
  message?: string
  itemType?: string
  gameTypeSlug?: string
  projectUrl?: string
  pluginProjectUrl?: string
  requestedByUsername?: string
  operationActor?: PluginActor
  dependencyOf?: boolean
  dependencyRootName?: string
  createdAt?: string
  updatedAt?: string
  completedAt?: string | null
}

export type PluginInstallListResponse = {
  results: PluginInstall[]
  count: number
  limit?: number
  offset?: number
  totals?: Record<string, number>
  actors?: Record<string, PluginActor>
}

export type PluginManifestItem = {
  id?: string
  name?: string
  slug: string
  source?: string
  version?: string
  projectUrl?: string
  gameTypeSlug?: string
  itemType?: string
  iconUrl?: string
  installedAt?: string
  updatedAt?: string
}

export type PluginManifestResponse = {
  plugins?: PluginManifestItem[]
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
  // Server detail ships the effective permission set used to gate actions.
  permissions?: string[]
  installBusy?: boolean
  variables?: Record<string, string>
  startup?: string
  template?: string
  gameSlug?: string
  subscription?: {
    id?: string
    status?: string
    billingCycle?: string
    currentPeriodEnd?: string
    plan?: {
      id?: string
      name?: string
    }
  }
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
  billingCycle?: string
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
  number?: string
  status?: string
  amount?: string | number
  listAmount?: string | number
  subtotal?: string | number
  discountAmount?: string | number
  couponCode?: string
  coupon?: { name?: string; code?: string }
  total?: string | number
  price?: string | number
  currency?: string
  name?: string
  serverName?: string
  planName?: string
  templateName?: string
  game?: string
  billingCycle?: string
  failureReason?: string
  createdAt?: string
  spec?: {
    gameName?: string
    templateName?: string
    templateSlug?: string
    memoryMb?: number
    diskMb?: number
    cpuPercent?: number
  }
  plan?: {
    id?: string
    name?: string
    recommendedPlayers?: string
  }
  promotion?: {
    label?: string
    endsAt?: string
  }
  serverId?: string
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
  updatedAt?: string
  sizeBytes?: number
  isLocked?: boolean
  isSuccessful?: boolean
  disk?: string
  sourceSnapshotId?: string
  checksum?: string
  taskId?: string
}

export type BackupListQuery = {
  q?: string
  status?: string
  disk?: string
  successful?: string
  locked?: string
  limit?: number
  offset?: number
}

export type BackupTaskResult = {
  taskId?: string
  backup?: Backup
}

export type BackupRestoreResult = {
  restore?: {
    hasRuntimeErrors?: boolean
    runtimeApplied?: boolean
    queued?: boolean
    dryRun?: boolean
    taskId?: string
  }
  taskId?: string
}

export type BackupListResponse = {
  results: Backup[]
  count: number
  limit?: number
  offset?: number
  totals?: {
    sizeBytes?: number
    locked?: number
    unlocked?: number
  }
  facets?: {
    statuses?: {
      key?: string
      status?: string
      count?: number
    }[]
  }
}

// GET /api/client/servers/{uuid}/tasks/{taskId}/ — create/restore task status.
// `result` may be a string i18n key.
export type TaskStatus = {
  taskId?: string
  state?: string
  failed?: boolean
  successful?: boolean
  ready?: boolean
  result?: string
  error?: string
  actionTitle?: string
  startedAt?: string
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
    name?: string
    description?: string
    rules?: VariableRules
  }
  createdAt?: string
  updatedAt?: string
}

export type VariableRuleType = "string" | "integer" | "number" | "boolean" | "enum"

export type VariableRules = {
  type?: VariableRuleType | string
  required?: boolean
  min?: number
  max?: number
  pattern?: string
  options?: (string | number)[]
}

export type VariableListMeta = {
  count?: number
  limit?: number
  offset?: number
  totals?: {
    managed?: number
    template?: number
    custom?: number
  }
  facets?: {
    kinds?: string[]
  }
  results?: ServerVariable[]
}

export type StartupRuntime = {
  runtimeApplied?: boolean
  runtimeNeeded?: boolean
  hasRuntimeErrors?: boolean
  runtimeErrors?: string[]
  changedKeys?: string[]
  variableCount?: number
  mode?: string
}

export type VariablesResponse =
  | ServerVariable[]
  | {
      results?: ServerVariable[]
      count?: number
      limit?: number
      offset?: number
      totals?: VariableListMeta["totals"]
      variables?: ServerVariable[]
      variableList?: VariableListMeta
      runtime?: StartupRuntime
    }

export type RestartPolicy = {
  crashAutoRestart: boolean
  minIntervalSeconds: number
  maxRestartsPerHour: number
}

export type RestartPolicyResponse =
  | RestartPolicy
  | {
      restartPolicy?: RestartPolicy
      runtime?: StartupRuntime
    }

export type NetworkAllocation = {
  id: string
  ip: string
  displayHost?: string
  port: number
  purpose?: string
  protocol?: string
  notes?: string
  serverName?: string
  createdAt?: string
  updatedAt?: string
}

export type NetworkListQuery = {
  q?: string
  purpose?: string
  limit?: number
  offset?: number
}

export type NetworkListResponse = {
  results: NetworkAllocation[]
  count: number
  limit?: number
  offset?: number
  totals?: { protected?: number; releasable?: number; [key: string]: number | undefined }
  facets?: { purposes?: Array<{ purpose: string; count: number }> }
  pinned?: {
    primary?: NetworkAllocation | null
    agent?: NetworkAllocation | null
    [key: string]: NetworkAllocation | null | undefined
  }
  pool?: { used?: number; limit?: number; [key: string]: unknown } | null
  reachability?: {
    status?: string
    latencyMs?: number
    checkedAt?: string
    [key: string]: unknown
  } | null
}

export type NetworkAvailability = {
  available: boolean
  ports: number[]
  inRange?: boolean
  remaining?: number
  used?: number
  limit?: number
  rangeStart?: number
  rangeEnd?: number
  suggestion?: number
}

export type DomainGuideRecord = {
  type: string
  name: string
  value: string
  hintKey?: string
}

export type DomainGuide = {
  modes: string[]
  defaultMode: string
  recordsByMode: Record<string, DomainGuideRecord[]>
}

export type DomainVerifyResult = {
  ok: boolean
  hostname?: string
  mode?: string
  displayAddress?: string
  error?: { code?: string; params?: Record<string, string | number> }
}

export type Snapshot = {
  id: string
  status: string
  createdAt: string
  sizeBytes?: number
  reason?: string
  taskId?: string
  successful?: boolean
}

export type SnapshotListResponse = {
  results: Snapshot[]
  count: number
  limit?: number
  offset?: number
}
