import { api } from "./client"
import type {
  PluginCatalogItem,
  PluginCatalogResponse,
  PluginInstallListResponse,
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
  catalog: (
    uuid: string,
    query: {
      q?: string
      compatibility?: string
      limit?: number
      offset?: number
    } = {}
  ) =>
    api.get<PluginCatalogResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/plugins/catalog/`,
      { query: { limit: 24, offset: 0, ...query } }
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
