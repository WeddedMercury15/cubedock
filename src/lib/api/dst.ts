import { agentRequest } from "./agent"

export type DstCluster = Record<string, unknown>
export type DstLists = Record<string, unknown>

export const dstApi = {
  cluster: (uuid: string) => agentRequest<DstCluster>(uuid, "/dst/cluster"),
  saveCluster: (uuid: string, payload: DstCluster) =>
    agentRequest(uuid, "/dst/cluster", { method: "PUT", body: payload }),
  lists: (uuid: string) => agentRequest<DstLists>(uuid, "/dst/lists"),
  saveLists: (uuid: string, payload: DstLists) =>
    agentRequest(uuid, "/dst/lists", { method: "PUT", body: payload }),
  command: (uuid: string, action: string, message?: string) =>
    agentRequest(uuid, "/dst/command", {
      method: "POST",
      body: { action, ...(message ? { message } : {}) },
    }),
}
