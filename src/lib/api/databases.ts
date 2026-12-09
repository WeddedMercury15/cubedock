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

export type DbTable = {
  name: string
  comment?: string
}

export type DbColumn = {
  name?: string
  type?: string
  nullable?: boolean
  key?: string
  default?: unknown
}

export type DbQueryResult = {
  columns?: Array<DbColumn | string>
  rows?: Array<Record<string, unknown> | unknown[]>
  total?: number
  affectedRows?: number
  message?: string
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
    const data = await agentRequest<DatabasesResponse | RemoteDatabase[]>(
      uuid,
      "/database/databases"
    )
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
  tables: async (uuid: string, database: string) => {
    const data = await agentRequest<{ tables?: DbTable[] } | DbTable[]>(
      uuid,
      `/database/databases/${encodeURIComponent(database)}/tables`
    )
    return Array.isArray(data) ? data : (data.tables ?? [])
  },
  columns: async (uuid: string, database: string, table: string) => {
    const data = await agentRequest<{ columns?: DbColumn[] } | DbColumn[]>(
      uuid,
      `/database/databases/${encodeURIComponent(database)}/tables/${encodeURIComponent(table)}/columns`
    )
    return Array.isArray(data) ? data : (data.columns ?? [])
  },
  rows: (
    uuid: string,
    database: string,
    table: string,
    query?: { limit?: number; offset?: number }
  ) =>
    agentRequest<DbQueryResult>(
      uuid,
      `/database/databases/${encodeURIComponent(database)}/tables/${encodeURIComponent(table)}/rows`,
      { query }
    ),
  query: (uuid: string, database: string, sql: string, maxRows = 200) =>
    agentRequest<DbQueryResult>(
      uuid,
      `/database/databases/${encodeURIComponent(database)}/query`,
      { method: "POST", body: { sql, maxRows }, timeout: 60_000 }
    ),
}
