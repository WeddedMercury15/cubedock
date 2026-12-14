import { agentToken } from "./agent"
import { API_BASE, api, readLanguage } from "./client"
import type {
  PluginCatalogDetailResponse,
  PluginCatalogItem,
  PluginCatalogResponse,
  PluginInstallListResponse,
  PluginManifestItem,
  PluginManifestResponse,
  PluginTranslationResponse,
  PluginUpdatesResponse,
} from "./types"

export const pluginsApi = {
  installed: (uuid: string, query: { limit?: number; offset?: number } = {}) =>
    api.get<PluginInstallListResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/plugins/`,
      { query: { limit: 20, offset: 0, ...query } }
    ),
  updates: (uuid: string) =>
    api.get<PluginUpdatesResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/plugins/updates/`
    ),
  manifest: async (uuid: string) => {
    const token = await agentToken(uuid)
    const response = await fetch(
      `${API_BASE}/server/${encodeURIComponent(uuid)}/api/plugins`,
      {
        headers: {
          Accept: "application/json",
          "Accept-Language": readLanguage(),
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    )
    if (!response.ok) {
      throw new Error(response.statusText || "Request failed")
    }
    const data = (await response.json()) as
      PluginManifestResponse | PluginManifestItem[]
    return Array.isArray(data) ? { plugins: data } : data
  },
  catalog: (
    uuid: string,
    query: {
      q?: string
      gameVersion?: string
      type?: string
      source?: string
      compatibility?: string
      limit?: number
      offset?: number
    } = {}
  ) =>
    api.get<PluginCatalogResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/plugins/catalog/`,
      {
        query: {
          q: query.q,
          game_version: query.gameVersion,
          mc_version: query.gameVersion,
          type: query.type,
          source: query.source,
          compatibility: query.compatibility,
          limit: query.limit ?? 24,
          offset: query.offset ?? 0,
        },
      }
    ),
  resolve: (
    uuid: string,
    slug: string,
    query: {
      gameVersion?: string
      serverType?: string
      type?: string
      version?: string
    } = {}
  ) =>
    api.get<PluginCatalogDetailResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/plugins/catalog/${encodeURIComponent(slug)}/`,
      {
        query: {
          resolve: 1,
          game_version: query.gameVersion,
          mc_version: query.gameVersion,
          server_type: query.serverType,
          type: query.type,
          version: query.version,
        },
      }
    ),
  translate: (
    items: { id: string; text: string }[],
    kind: "name" | "description",
    target = "zh-hans"
  ) =>
    api.post<PluginTranslationResponse>("/api/client/plugins/translate/", {
      items,
      target,
      kind,
    }),
  install: (
    uuid: string,
    item: PluginCatalogItem,
    options: { force?: boolean } = {}
  ) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/plugins/`,
      {
        pluginId: item.id,
        version: item.version,
        item_type: item.itemType,
        force: options.force || undefined,
      }
    ),
  remove: (uuid: string, id: string) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/plugins/${encodeURIComponent(id)}/remove/`
    ),
  update: (uuid: string, id: string, version?: string) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/plugins/${encodeURIComponent(id)}/update/`,
      version ? { version } : {}
    ),
}
