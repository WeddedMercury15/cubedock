import { api } from "./client"
import type { ClientTemplate, ClientTemplateListResponse } from "./types"

export const templatesApi = {
  list: (gameType?: string) =>
    api.get<ClientTemplateListResponse>("/api/client/templates/", {
      query: { game_type: gameType, limit: 500 },
    }),
  get: (id: string) =>
    api.get<ClientTemplate>(
      `/api/client/templates/${encodeURIComponent(id)}/`
    ),
}
