import { agentFetch, agentRequest } from "./agent"

export type DatabaseStatus = {
  enabled?: boolean
  running?: boolean
  host?: string
  port?: number
  version?: string
  maxDatabases?: number
  bufferPoolMb?: number
}

export type RemoteDatabase = {
  name: string
  username: string
  password?: string
  host?: string
  port?: number
  createdAt?: string
  tableCount?: number
}

export type DbTable = {
  name: string
  comment?: string
  rows?: number
  dataBytes?: number
  engine?: string
}

export type DbColumn = {
  name?: string
  type?: string
  nullable?: boolean
  key?: string
  default?: unknown
  extra?: string
}

export type DbQueryResult = {
  columns?: Array<DbColumn | string>
  rows?: Array<Record<string, unknown> | unknown[]>
  total?: number
  primaryKey?: string[]
  affectedRows?: number
  message?: string
  durationMs?: number
}

export type RowFilter = { column: string; op?: string; value: string }
export type RowsQuery = {
  limit?: number
  offset?: number
  orderBy?: string
  orderDir?: "asc" | "desc"
  filters?: RowFilter[]
}

export type SavedQuery = {
  id: string
  name: string
  sql: string
  createdAt?: string
}

type DatabasesResponse = {
  databases?: RemoteDatabase[]
  status?: DatabaseStatus
}

const dbPath = (database: string) =>
  `/database/databases/${encodeURIComponent(database)}`
const tablePath = (database: string, table: string) =>
  `${dbPath(database)}/tables/${encodeURIComponent(table)}`

export const databasesApi = {
  status: async (uuid: string): Promise<DatabaseStatus> => {
    const data = await agentRequest<{ status: DatabaseStatus }>(
      uuid,
      "/database/status"
    )
    return data.status
  },
  enable: (uuid: string) =>
    agentRequest(uuid, "/database/enable", { method: "POST", body: {} }),
  disable: (uuid: string) =>
    agentRequest(uuid, "/database/disable", { method: "POST", body: {} }),

  list: async (uuid: string) => {
    // Old frontend reads `b.databases` / `b.status` from the databases response.
    const data = await agentRequest<DatabasesResponse>(uuid, "/database/databases")
    return { databases: data.databases ?? [], status: data.status }
  },

  create: (uuid: string, name: string) =>
    agentRequest(uuid, "/database/databases", {
      method: "POST",
      body: { name },
    }),
  remove: (uuid: string, name: string) =>
    agentRequest(uuid, dbPath(name), { method: "DELETE" }),
  resetPassword: (uuid: string, name: string) =>
    agentRequest(uuid, `${dbPath(name)}/reset-password`, {
      method: "POST",
      body: {},
    }),

  tables: async (uuid: string, database: string) => {
    const data = await agentRequest<{ tables?: DbTable[] }>(
      uuid,
      `${dbPath(database)}/tables`
    )
    return data.tables ?? []
  },

  columns: async (uuid: string, database: string, table: string) => {
    const data = await agentRequest<{ columns?: DbColumn[] }>(
      uuid,
      `${tablePath(database, table)}/columns`
    )
    return data.columns ?? []
  },

  ddl: async (uuid: string, database: string, table: string) => {
    const data = await agentRequest<{ ddl?: string }>(
      uuid,
      `${tablePath(database, table)}/ddl`
    )
    return data.ddl ?? ""
  },

  rows: (uuid: string, database: string, table: string, query?: RowsQuery) => {
    const normalized: Record<string, string | number> = {}
    if (query?.limit != null) normalized.limit = query.limit
    if (query?.offset != null) normalized.offset = query.offset
    if (query?.orderBy) normalized.orderBy = query.orderBy
    if (query?.orderDir) normalized.orderDir = query.orderDir
    if (query?.filters?.length) normalized.filters = JSON.stringify(query.filters)
    return agentRequest<DbQueryResult>(uuid, `${tablePath(database, table)}/rows`, {
      query: normalized,
    })
  },

  insertRow: (uuid: string, database: string, table: string, values: Record<string, unknown>) =>
    agentRequest(uuid, `${tablePath(database, table)}/rows`, {
      method: "POST",
      body: { values },
    }),
  updateRow: (
    uuid: string,
    database: string,
    table: string,
    key: Record<string, unknown>,
    set: Record<string, unknown>
  ) =>
    agentRequest(uuid, `${tablePath(database, table)}/rows`, {
      method: "PUT",
      body: { key, set },
    }),
  deleteRow: (
    uuid: string,
    database: string,
    table: string,
    key: Record<string, unknown>
  ) =>
    agentRequest(uuid, `${tablePath(database, table)}/rows`, {
      method: "DELETE",
      body: { key },
    }),

  exportCsv: async (uuid: string, database: string, table: string) => {
    const response = await agentFetch(uuid, `${tablePath(database, table)}/csv`, {
      timeout: 600_000,
    })
    return response.blob()
  },

  savedQueries: async (uuid: string, database: string) => {
    const data = await agentRequest<{ queries?: SavedQuery[] }>(
      uuid,
      `${dbPath(database)}/saved-queries`
    )
    return data.queries ?? []
  },
  saveQuery: (uuid: string, database: string, name: string, sql: string) =>
    agentRequest(uuid, `${dbPath(database)}/saved-queries`, {
      method: "POST",
      body: { name, sql },
    }),
  deleteQuery: (uuid: string, database: string, id: string) =>
    agentRequest(uuid, `${dbPath(database)}/saved-queries/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  query: async (uuid: string, database: string, sql: string, maxRows = 200) => {
    const data = await agentRequest<{ result: DbQueryResult }>(
      uuid,
      `${dbPath(database)}/query`,
      { method: "POST", body: { sql, maxRows }, timeout: 60_000 }
    )
    return data.result
  },
}
