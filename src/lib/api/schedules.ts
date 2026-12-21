import { agentRequest } from "./agent"

export type ScheduleStep = {
  type: string
  payload: string
  delaySec: number
  continueOnFailure: boolean
}

export type ScheduleRunStep = {
  index: number
  type: string
  status: string
  error?: string
}

export type ScheduleLastRun = {
  steps?: ScheduleRunStep[]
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
  lastRun?: ScheduleLastRun
}

export type ScheduleTotals = {
  enabled?: number
  disabled?: number
  command?: number
  cleanup?: number
  lifecycle?: number
  backupReminder?: number
  running?: number
  success?: number
  failed?: number
}

export type ScheduleListResponse = {
  results?: Schedule[]
  tasks?: Schedule[]
  count?: number
  limit?: number
  offset?: number
  totals?: ScheduleTotals
}

export type ScheduleListQuery = {
  q?: string
  status?: string
  type?: string
  lastStatus?: string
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

export type ScheduleDetailResponse = {
  task?: Schedule
}

export type ScheduleRunResponse = {
  task?: Schedule
}

export const schedulesApi = {
  list: (uuid: string, query: ScheduleListQuery = {}) =>
    agentRequest<ScheduleListResponse | Schedule[]>(uuid, "/schedule", {
      query: {
        q: query.q,
        status: query.status,
        type: query.type,
        lastStatus: query.lastStatus,
        limit: query.limit,
        offset: query.offset,
      },
    }),
  detail: (uuid: string, name: string) =>
    agentRequest<ScheduleDetailResponse>(
      uuid,
      `/schedule/${encodeURIComponent(name)}`
    ),
  create: (uuid: string, body: SchedulePayload) =>
    agentRequest(uuid, "/schedule", { method: "POST", body }),
  update: (uuid: string, name: string, body: SchedulePayload) =>
    agentRequest(uuid, `/schedule/${encodeURIComponent(name)}`, {
      method: "PUT",
      body,
    }),
  run: (uuid: string, name: string) =>
    agentRequest<ScheduleRunResponse | undefined>(
      uuid,
      `/schedule/${encodeURIComponent(name)}/run`,
      { method: "POST" }
    ),
  remove: (uuid: string, name: string) =>
    agentRequest(uuid, `/schedule/${encodeURIComponent(name)}`, {
      method: "DELETE",
    }),
}

/** Types offered by the editor and filter (cloud-archive is managed elsewhere). */
export const SCHEDULE_TYPES = [
  "command",
  "start",
  "stop",
  "restart",
  "cleanup",
  "backup-reminder",
] as const
