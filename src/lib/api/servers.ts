import { ApiError, api } from "./client"
import type {
  ConsoleToken,
  CreateServerPayload,
  CreateServerResult,
  PowerAction,
  ServerDetail,
  ServerListResponse,
  ServerOrder,
} from "./types"

export const serversApi = {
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
  order: (orderId: string) =>
    api.get<ServerOrder>(
      `/api/client/server-orders/${encodeURIComponent(orderId)}/`
    ),
  payOrder: (orderId: string) =>
    api.post<CreateServerResult>(
      `/api/client/server-orders/${encodeURIComponent(orderId)}/pay/`,
      {}
    ),
  power: (uuid: string, action: PowerAction) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/power/`,
      { action }
    ),
  consoleToken: (uuid: string) =>
    api.get<ConsoleToken>(
      `/api/client/servers/${encodeURIComponent(uuid)}/console-token/`
    ),
}
