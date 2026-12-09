import { api } from "./client"
import type {
  PluginCatalogItem,
  PluginCatalogResponse,
  PluginInstallListResponse,
  PluginUpdatesResponse,
} from "./types"

export const pluginsApi = {
  installed: (uuid: string) =>
    api.get<PluginInstallListResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/plugins/`,
      { query: { limit: 100 } }
    ),
  updates: (uuid: string) =>
    api.get<PluginUpdatesResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/plugins/updates/`
    ),
  catalog: (
    uuid: string,
    query: { q?: string; limit?: number; offset?: number } = {}
  ) =>
    api.get<PluginCatalogResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/plugins/catalog/`,
      { query: { limit: 24, offset: 0, ...query } }
    ),
  install: (uuid: string, item: PluginCatalogItem) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/plugins/`,
      {
        pluginId: item.id,
        version: item.version,
        item_type: item.itemType,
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
