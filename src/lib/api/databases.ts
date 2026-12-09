import { agentRequest } from "./agent"

export type DatabaseStatus = {
  enabled?: boolean
  running?: boolean
  address?: string
  limit?: number
}

export type RemoteDatabase = {
  name: string
  username: string
  password?: string
}

type DatabasesResponse = {
  databases?: RemoteDatabase[]
  address?: string
  limit?: number
}

export const databasesApi = {
  status: (uuid: string) =>
    agentRequest<DatabaseStatus>(uuid, "/database/status"),
  enable: (uuid: string) =>
    agentRequest(uuid, "/database/enable", { method: "POST", body: {} }),
  disable: (uuid: string) =>
    agentRequest(uuid, "/database/disable", { method: "POST", body: {} }),
  list: async (uuid: string) => {
    const data = await agentRequest<
      DatabasesResponse | RemoteDatabase[]
    >(uuid, "/database/databases")
    if (Array.isArray(data)) {
      return { databases: data, address: undefined, limit: undefined }
    }
    return {
      databases: data.databases ?? [],
      address: data.address,
      limit: data.limit,
    }
  },
  create: (uuid: string, name: string) =>
    agentRequest(uuid, "/database/databases", {
      method: "POST",
      body: { name },
    }),
  remove: (uuid: string, name: string) =>
    agentRequest(uuid, `/database/databases/${encodeURIComponent(name)}`, {
      method: "DELETE",
    }),
  resetPassword: (uuid: string, name: string) =>
    agentRequest(
      uuid,
      `/database/databases/${encodeURIComponent(name)}/reset-password`,
      { method: "POST", body: {} }
    ),
}
