import { agentRequest, agentToken } from "./agent"
import { API_BASE, api } from "./client"

export type MgmtPanelVersion = {
  version: string
  recommended?: boolean
  label?: string
}

export type MgmtPanel = {
  id: string
  name?: string
  nameKey?: string
  descriptionKey?: string
  kind?: "native" | "external" | string
  componentKey?: string
  iconKey?: string
  proxyPrefix?: string
  entryPath?: string
  enabled?: boolean
  available?: boolean
  catalogVisible?: boolean
  catalogState?: string
  defaultPackageVersion?: string
  installedPackageVersion?: string
  packageVersions?: MgmtPanelVersion[]
  supportsVersionSelect?: boolean
  requiresGameRestart?: boolean
}

export type MgmtPanelListResponse = {
  results: MgmtPanel[]
}

export type MgmtPanelActionResult = {
  processAction?: string
  processMessage?: string
  processRunning?: boolean
  processStatus?: string
  requiresGameRestart?: boolean
}

const EMBED_TOKEN_HEADER = "X-NP-Embed-Token"

export const mgmtPanelsApi = {
  list: (uuid: string, mode = "all") =>
    api.get<MgmtPanelListResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/mgmt-panels/`,
      { query: { mode } }
    ),
  enable: (uuid: string, id: string, version?: string) =>
    api.post<MgmtPanelActionResult>(
      `/api/client/servers/${encodeURIComponent(uuid)}/mgmt-panels/${encodeURIComponent(id)}/enable/`,
      version ? { version } : {}
    ),
  disable: (uuid: string, id: string) =>
    api.post<MgmtPanelActionResult>(
      `/api/client/servers/${encodeURIComponent(uuid)}/mgmt-panels/${encodeURIComponent(id)}/disable/`
    ),
  switchVersion: (uuid: string, id: string, version: string) =>
    api.post<MgmtPanelActionResult>(
      `/api/client/servers/${encodeURIComponent(uuid)}/mgmt-panels/${encodeURIComponent(id)}/switch-version/`,
      { version }
    ),
  reinstall: (uuid: string, id: string) =>
    api.post<MgmtPanelActionResult>(
      `/api/client/servers/${encodeURIComponent(uuid)}/mgmt-panels/${encodeURIComponent(id)}/reinstall/`
    ),
  start: (uuid: string, id: string) =>
    agentRequest(uuid, `/mgmt-panels/${encodeURIComponent(id)}/start`, {
      method: "POST",
    }),
  async createEmbedSession(base: string, token: string) {
    const root = base.endsWith("/") ? base.slice(0, -1) : base
    const response = await fetch(`${root}/__np_embed_session`, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: { [EMBED_TOKEN_HEADER]: token },
    })
    return response.ok
  },
  buildEmbedUrl(base: string, entryPath: string | undefined, nonce: number) {
    const root = base.endsWith("/") ? base.slice(0, -1) : base
    const path = !entryPath || entryPath === "/" ? "/" : entryPath
    const normalized = path.startsWith("/") ? path : `/${path}`
    return `${root}${normalized}?np_embed=${nonce}`
  },
  async embedInfo(uuid: string, panel: MgmtPanel) {
    if (!panel.proxyPrefix) {
      return null
    }
    const root = panel.proxyPrefix.endsWith("/")
      ? panel.proxyPrefix.slice(0, -1)
      : panel.proxyPrefix
    const base = `${API_BASE}/server/${encodeURIComponent(uuid)}${root}`
    const token = await agentToken(uuid)
    if (token) {
      await mgmtPanelsApi.start(uuid, panel.id).catch(() => null)
      const ok = await mgmtPanelsApi.createEmbedSession(base, token)
      if (!ok) {
        return null
      }
    }
    return mgmtPanelsApi.buildEmbedUrl(base, panel.entryPath, Date.now())
  },
}
