import { ApiError, api } from "./client"
import type {
  ActivityListResponse,
  ActivityLog,
  BackupListQuery,
  BackupListResponse,
  BackupRestoreResult,
  BackupTaskResult,
  Backup,
  ConsoleToken,
  CreatePlanOption,
  CreateServerPayload,
  CreateServerResult,
  ClientTemplate,
  DomainGuide,
  DomainVerifyResult,
  NetworkAvailability,
  NetworkAllocation,
  NetworkListQuery,
  NetworkListResponse,
  PowerAction,
  ReinstallPayload,
  RestartPolicy,
  RestartPolicyResponse,
  ServerDetail,
  ServerListResponse,
  ServerMetrics,
  ServerOrder,
  ServerVariable,
  SnapshotListResponse,
  SubuserListResponse,
  TaskStatus,
  VariablesResponse,
} from "./types"

export type CreateAssistantResponse = {
  message?: string
  questions?: Array<
    | string
    | {
        id?: string
        text?: string
        options?: Array<string | { label?: string; value?: string }>
      }
  >
  draftPatch?: Record<string, unknown>
  auditId?: number
  async?: boolean
  taskId?: string
  status?: string
  progress?: string
  routeToCheckout?: { orderId?: string }
}

export type GameVersionCatalog = {
  versions: string[]
  latest?: string
  source?: string
  branches?: Array<{ name: string; description?: string }>
  compatibleVersions?: Record<string, string>
  supportsLoaderVersions?: boolean
}

export const serversApi = {
  createPlans: () =>
    api.get<{ results: CreatePlanOption[]; count?: number }>(
      "/api/client/plans/",
      { query: { limit: 500, offset: 0, for_create: 1 } }
    ),
  gameVersions: (query: {
    game: string
    distribution?: string
    mcVersion?: string
  }) =>
    api.get<GameVersionCatalog>("/api/client/game-versions/", {
      query: {
        game: query.game,
        distribution: query.distribution,
        mc_version: query.mcVersion,
      },
    }),
  list: (query?: { query?: string; status?: string }) =>
    api.get<ServerListResponse>("/api/client/servers/", { query }),
  get: (uuid: string) =>
    api.get<ServerDetail>(`/api/client/servers/${encodeURIComponent(uuid)}/`),
  create: async (payload: CreateServerPayload) => {
    try {
      return await api.post<CreateServerResult>(
        "/api/client/server-orders/",
        payload
      )
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.status === 404 || error.status === 405)
      ) {
        return api.post<CreateServerResult>("/api/client/servers/", payload)
      }
      throw error
    }
  },
  preflight: (payload: CreateServerPayload) =>
    api.post<{
      ok?: boolean
      errors?: Record<string, string | string[]>
      message?: string
    }>("/api/client/servers/preflight/", payload),
  template: (id: string) =>
    api.get<ClientTemplate>(`/api/client/templates/${encodeURIComponent(id)}/`),
  createAssistantChat: (payload: {
    message: string
    draft: Record<string, unknown>
    history: Array<{ role: string; text: string }>
    locale: string
    questionAnswers?: Array<{ id?: string; answer?: string }>
  }) =>
    api.post<CreateAssistantResponse>(
      "/api/client/create-assistant/chat/",
      payload,
      { signal: AbortSignal.timeout(30_000) }
    ),
  createAssistantTask: (id: string) =>
    api.get<CreateAssistantResponse>(
      `/api/client/create-assistant/tasks/${encodeURIComponent(id)}/`,
      { signal: AbortSignal.timeout(15_000) }
    ),
  order: (orderId: string) =>
    api.get<ServerOrder>(
      `/api/client/server-orders/${encodeURIComponent(orderId)}/`
    ),
  payOrder: (orderId: string) =>
    api.post<CreateServerResult>(
      `/api/client/server-orders/${encodeURIComponent(orderId)}/pay/`,
      { paymentMethod: "wallet" }
    ),
  applyOrderCoupon: (orderId: string, code: string) =>
    api.post<ServerOrder>(
      `/api/client/server-orders/${encodeURIComponent(orderId)}/coupon/`,
      { code }
    ),
  cancelOrder: (orderId: string) =>
    api.post<unknown>(
      `/api/client/server-orders/${encodeURIComponent(orderId)}/cancel/`
    ),
  power: (uuid: string, action: PowerAction) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/power/`,
      { action }
    ),
  batchPower: (ids: string[], action: PowerAction, preview = false) =>
    api.post<unknown>("/api/client/servers/batch-power/", {
      serverIds: ids,
      action,
      preview,
    }),
  consoleToken: (uuid: string) =>
    api.get<ConsoleToken>(
      `/api/client/servers/${encodeURIComponent(uuid)}/console-token/`
    ),
  metrics: (
    uuid: string,
    query: { start: string; end: string; bucketSeconds?: number }
  ) =>
    api.get<ServerMetrics>(
      `/api/client/servers/${encodeURIComponent(uuid)}/metrics/`,
      { query }
    ),
  backups: (uuid: string, query?: BackupListQuery) =>
    api.get<BackupListResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/backups/`,
      { query }
    ),
  createBackup: (uuid: string, name: string) =>
    api.post<BackupTaskResult>(
      `/api/client/servers/${encodeURIComponent(uuid)}/backups/`,
      { name }
    ),
  restoreBackup: (uuid: string, id: string, reason = "") =>
    api.post<BackupRestoreResult>(
      `/api/client/servers/${encodeURIComponent(uuid)}/backups/${encodeURIComponent(id)}/restore/`,
      { reason }
    ),
  updateBackup: (
    uuid: string,
    id: string,
    body: { name?: string; disk?: string; locked?: boolean }
  ) =>
    api.patch<Backup>(
      `/api/client/servers/${encodeURIComponent(uuid)}/backups/${encodeURIComponent(id)}/`,
      body
    ),
  lockBackup: (uuid: string, id: string, locked: boolean) =>
    api.post<Backup>(
      `/api/client/servers/${encodeURIComponent(uuid)}/backups/${encodeURIComponent(id)}/lock/`,
      { locked }
    ),
  deleteBackup: (uuid: string, id: string) =>
    api.delete<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/backups/${encodeURIComponent(id)}/`
    ),
  taskStatus: (uuid: string, taskId: string) =>
    api.get<TaskStatus>(
      `/api/client/servers/${encodeURIComponent(uuid)}/tasks/${encodeURIComponent(taskId)}/`
    ),
  activity: (
    uuid: string,
    query?: {
      q?: string
      action?: string
      actor?: string
      since?: string
      until?: string
      limit?: number
      offset?: number
    }
  ) =>
    api.get<ActivityListResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/activity/`,
      { query }
    ),
  activityDetail: (uuid: string, id: string) =>
    api.get<ActivityLog>(
      `/api/client/servers/${encodeURIComponent(uuid)}/activity/${encodeURIComponent(id)}/`
    ),
  update: (uuid: string, body: Record<string, unknown>) =>
    api.patch<ServerDetail>(
      `/api/client/servers/${encodeURIComponent(uuid)}/`,
      body
    ),
  remove: (uuid: string, body?: Record<string, unknown>) =>
    api.delete<unknown>(`/api/client/servers/${encodeURIComponent(uuid)}/`, {
      body,
    }),
  subusers: (uuid: string) =>
    api.get<SubuserListResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/subusers/`
    ),
  addSubuser: (uuid: string, username: string, permissions: string[]) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/subusers/`,
      { username, permissions }
    ),
  updateSubuser: (uuid: string, id: string, permissions: string[]) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/subusers/${encodeURIComponent(id)}/permissions/`,
      { permissions }
    ),
  removeSubuser: (uuid: string, id: string) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/subusers/${encodeURIComponent(id)}/remove/`
    ),
  variables: (
    uuid: string,
    query?: { q?: string; kind?: string; limit?: number; offset?: number }
  ) =>
    api.get<VariablesResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/variables/`,
      { query: { limit: 250, offset: 0, ...query } }
    ),
  saveVariables: (uuid: string, items: { key: string; value: string }[]) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/variables/`,
      { items }
    ),
  variableDetail: (uuid: string, id: string) =>
    api.get<ServerVariable>(
      `/api/client/servers/${encodeURIComponent(uuid)}/variables/${encodeURIComponent(id)}/`
    ),
  deleteVariable: (uuid: string, id: string) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/variables/${encodeURIComponent(id)}/delete/`
    ),
  syncVariables: (uuid: string) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/variables/sync-runtime/`
    ),
  restartPolicy: (uuid: string) =>
    api.get<RestartPolicyResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/restart-policy/`
    ),
  saveRestartPolicy: (uuid: string, body: RestartPolicy) =>
    api.post<RestartPolicyResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/restart-policy/`,
      body
    ),
  network: (uuid: string, query?: NetworkListQuery) =>
    api.get<NetworkListResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/network/`,
      { query: query as Record<string, string | number | boolean | null | undefined> }
    ),
  networkAvailability: (uuid: string, query: { port: number; count: number }) =>
    api.get<NetworkAvailability>(
      `/api/client/servers/${encodeURIComponent(uuid)}/network/availability/`,
      { query: { port: query.port, count: query.count } }
    ),
  networkDomainGuide: (uuid: string, hostname?: string) =>
    api.get<DomainGuide>(
      `/api/client/servers/${encodeURIComponent(uuid)}/network/domain-guide/`,
      { query: { hostname: hostname || undefined } }
    ),
  networkDomainVerify: (uuid: string, body: { hostname: string; mode: string }) =>
    api.post<DomainVerifyResult>(
      `/api/client/servers/${encodeURIComponent(uuid)}/network/domain-verify/`,
      body
    ),
  connectivityCheck: (uuid: string) =>
    api.post<Record<string, unknown>>(
      `/api/client/servers/${encodeURIComponent(uuid)}/connectivity-check/`,
      {},
      { signal: AbortSignal.timeout(45_000) }
    ),
  shareLink: (uuid: string) =>
    api.get<{
      token?: string
      shareToken?: string
      url?: string
      expiresAt?: string
      lineCount?: number
    }>(`/api/client/servers/${encodeURIComponent(uuid)}/share-link/`),
  addAllocation: (uuid: string, body: { purpose?: string } = {}) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/network/`,
      body
    ),
  updateAllocation: (
    uuid: string,
    id: string,
    body: { notes?: string; purpose?: string }
  ) =>
    api.patch<NetworkAllocation>(
      `/api/client/servers/${encodeURIComponent(uuid)}/network/${encodeURIComponent(id)}/`,
      body
    ),
  releaseAllocation: (uuid: string, id: string) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/network/${encodeURIComponent(id)}/release/`
    ),
  promoteAllocation: (uuid: string, id: string) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/network/${encodeURIComponent(id)}/promote/`
    ),
  snapshots: (uuid: string) =>
    api.get<SnapshotListResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/snapshots/`,
      { query: { status: "completed", limit: 200, offset: 0 } }
    ),
  rollbackSnapshot: (uuid: string, id: string, reason = "") =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/snapshots/${encodeURIComponent(id)}/rollback/`,
      { reason }
    ),
  reinstall: (uuid: string, payload: ReinstallPayload) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/reinstall/`,
      payload
    ),
}
