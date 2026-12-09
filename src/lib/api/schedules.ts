import { agentRequest } from "./agent"

export type ScheduleStep = {
  type: string
  payload: string
  delaySec: number
  continueOnFailure: boolean
}

export type Schedule = {
  id: string
  name: string
  cron: string
  enabled: boolean
  type: string
  payload?: string
  steps?: ScheduleStep[]
  nextRunAt?: string
  lastRunAt?: string
  lastStatus?: string
  lastError?: string
}

type ScheduleListResponse = {
  results?: Schedule[]
  tasks?: Schedule[]
  count?: number
  limit?: number
  offset?: number
}

export type SchedulePayload = {
  name: string
  cron: string
  enabled: boolean
  type: string
  payload: string
  steps: ScheduleStep[]
}

export const schedulesApi = {
  list: async (uuid: string) => {
    const data = await agentRequest<ScheduleListResponse | Schedule[]>(
      uuid,
      "/schedule",
      { query: { limit: 100, offset: 0 } }
    )
    if (Array.isArray(data)) {
      return data
    }
    return data.results ?? data.tasks ?? []
  },
  create: (uuid: string, body: SchedulePayload) =>
    agentRequest(uuid, "/schedule", { method: "POST", body }),
  update: (uuid: string, id: string, body: SchedulePayload) =>
    agentRequest(uuid, `/schedule/${encodeURIComponent(id)}`, {
      method: "PUT",
      body,
    }),
  run: (uuid: string, id: string) =>
    agentRequest(uuid, `/schedule/${encodeURIComponent(id)}/run`, {
      method: "POST",
    }),
  remove: (uuid: string, id: string) =>
    agentRequest(uuid, `/schedule/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
}

export const SCHEDULE_TYPES = [
  "command",
  "restart",
  "stop",
  "start",
  "backup-reminder",
] as const
