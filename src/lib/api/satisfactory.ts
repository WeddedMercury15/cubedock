import { agentRequest } from "./agent"

export const satisfactoryApi = {
  info: (uuid: string) =>
    agentRequest<Record<string, unknown>>(uuid, "/satisfactory/info"),
  state: (uuid: string) =>
    agentRequest<Record<string, unknown>>(uuid, "/satisfactory/state"),
  login: (uuid: string, password: string) =>
    agentRequest(uuid, "/satisfactory/password", {
      method: "POST",
      body: { password },
    }),
  rpc: (uuid: string, fn: string, data: Record<string, unknown> = {}) =>
    agentRequest<Record<string, unknown>>(uuid, "/satisfactory/rpc", {
      method: "POST",
      body: { function: fn, data },
    }),
}
